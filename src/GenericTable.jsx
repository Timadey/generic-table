import React from "react";
import {
    Button,
    Input,
    Pagination,
    Table,
    TableBody,
    TableCell,
    TableColumn,
    TableHeader,
    TableRow,
} from "@heroui/react";
import { useAsyncList } from "@react-stately/data";
import { SearchIcon } from "lucide-react";
import { useDebounce } from "use-debounce";

/**
 * Helper function to format date for search matching
 * @param {string|Date} dateValue 
 * @returns {string}
 */
function formatDateForSearch(dateValue) {
    if (!dateValue) return "";

    try {
        const date = new Date(dateValue);
        if (isNaN(date.getTime())) return "";

        return [
            date.toLocaleDateString("en-US"), // MM/DD/YYYY
            date.toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
            }), // Full date format
            date.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric"
            }), // Dec 25, 2023
            date.toISOString().split('T')[0], // YYYY-MM-DD
            date.getFullYear().toString(), // Year only
            date.toLocaleDateString("en-US", { month: "long" }), // Month name
        ].join(" ");
    } catch (error) {
        return "";
    }
}

/**
 * A Generic Table component built on HeroUI's Table component.
 * Features:
 * - Client-side searching (filtering)
 * - Client-side sorting
 * - Pagination
 * - Asynchronous data fetching or static data
 * - Custom cell rendering
 *
 * @param {Array} columns - List of column definitions { name, uid, sortable, getValue }
 * @param {string|null} fetchUrl - Optional URL to fetch data from
 * @param {Array} data - Static data if fetchUrl is not provided
 * @param {string} title - Table title
 * @param {Array<number>} rowsPerPageOptions - Options for rows per page selector
 * @param {Function|null} renderCell - Custom render function for cells (item, columnKey, index)
 */
export default function GenericTable({
                                         columns = [],
                                         fetchUrl = null,
                                         data: providedData = [],
                                         title = "Data Table",
                                         rowsPerPageOptions = [5, 10, 15],
                                         renderCell = null,
                                         ...props
                                     }) {
    const [page, setPage] = React.useState(1);
    const [rowsPerPage, setRowsPerPage] = React.useState(rowsPerPageOptions[0]);
    const [searchValue, setSearchValue] = React.useState("");
    const [debouncedSearch] = useDebounce(searchValue, 300);
    const [isLoading, setIsLoading] = React.useState(false);

    // Initial and reload based on search
    React.useEffect(() => {
        list.reload();
    }, [debouncedSearch]);

    const list = useAsyncList({
        async load() {
            let items;
            setIsLoading(true);
            try {
                if (fetchUrl) {
                    const res = await fetch(fetchUrl);
                    items = await res.json();
                } else {
                    items = providedData;
                }

                // Apply filtering if searchValue is not empty
                if (searchValue) {
                    const lowerSearch = searchValue.toLowerCase();
                    items = items.filter((item) =>
                        columns.some((col) => {
                            let value = col.getValue ? col.getValue(item) : item[col.uid];

                            // Special handling for common date field patterns
                            const isDateField = col.uid === "when_bought" ||
                                col.uid === "created_at" ||
                                col.uid === "processed_at" ||
                                col.name.toLowerCase().includes("date") ||
                                col.name.toLowerCase().includes("at");

                            if (isDateField) {
                                value = formatDateForSearch(value);
                            }

                            const searchableValue = value?.toString().toLowerCase() || "";
                            return searchableValue.includes(lowerSearch);
                        })
                    );
                }
            } catch (error) {
                console.error("Error loading data:", error);
                items = [];
            }
            setIsLoading(false);
            return { items };
        },

        async sort({ items, sortDescriptor }) {
            const columnKey = sortDescriptor.column;
            const direction = sortDescriptor.direction;
            const sortColumn = columns.find(col => col.uid === columnKey);

            return {
                items: [...items].sort((a, b) => {
                    let valA = sortColumn?.getValue ? sortColumn.getValue(a) : a[columnKey];
                    let valB = sortColumn?.getValue ? sortColumn.getValue(b) : b[columnKey];

                    // Handle null/undefined values
                    if (valA == null && valB == null) return 0;
                    if (valA == null) return direction === "descending" ? 1 : -1;
                    if (valB == null) return direction === "descending" ? -1 : 1;

                    // Date comparison for date-like columns
                    const isDateField = columnKey === "when_bought" ||
                        columnKey === "created_at" ||
                        columnKey === "processed_at" ||
                        sortColumn?.name?.toLowerCase().includes("date") ||
                        sortColumn?.name?.toLowerCase().includes("at");

                    if (isDateField) {
                        const dateA = new Date(valA);
                        const dateB = new Date(valB);

                        if (!isNaN(dateA.getTime()) && !isNaN(dateB.getTime())) {
                            return direction === "descending" ? dateB - dateA : dateA - dateB;
                        }
                    }

                    // Numeric comparison
                    const numA = parseFloat(valA);
                    const numB = parseFloat(valB);
                    const bothAreNumbers = !isNaN(numA) && !isNaN(numB);

                    if (bothAreNumbers) {
                        return direction === "descending" ? numB - numA : numA - numB;
                    }

                    // Default string comparison
                    valA = valA?.toString().toLowerCase() ?? "";
                    valB = valB?.toString().toLowerCase() ?? "";

                    const cmp = valA.localeCompare(valB);
                    return direction === "descending" ? -cmp : cmp;
                }),
            };
        },
    });

    const pages = Math.ceil(list.items.length / rowsPerPage) || 1;
    const start = (page - 1) * rowsPerPage;
    const end = start + rowsPerPage;
    const paginatedItems = React.useMemo(() => list.items.slice(start, end), [list.items, start, end]);

    const resolvedRenderCell = renderCell ?? ((item, columnKey) => item[columnKey] ?? "-");

    const onNextPage = () => page < pages && setPage((p) => p + 1);
    const onPreviousPage = () => page > 1 && setPage((p) => p - 1);

    const onRowsPerPageChange = (e) => {
        setRowsPerPage(Number(e.target.value));
        setPage(1);
    };

    const topContent = (
        <div className="flex flex-col gap-4">
            <h1 className="font-bold text-xl">{title}</h1>
            <Input
                isClearable
                className="w-full sm:max-w-[300px]"
                variant="flat"
                classNames={{
                    inputWrapper: [
                        "border-none",
                        "shadow-none",
                        "bg-default-100",
                        "data-[hover=true]:bg-default-200",
                        "data-[focus=true]:bg-default-100",
                        "group-data-[focus=true]:bg-default-100",
                    ],
                    input: "border-none shadow-none bg-transparent",
                    innerWrapper: "border-none shadow-none bg-transparent",
                }}
                placeholder="Search by any field..."
                value={searchValue}
                onClear={() => setSearchValue("")}
                onChange={(e) => setSearchValue(e.target.value)}
                startContent={<SearchIcon className="text-default-300" size={18} />}
            />

            <div className="flex justify-between text-xs md:text-sm items-center">
                <span className="text-default-400 text-xs">Total {list.items.length} rows</span>
                <label className="flex items-center text-xs text-default-400">
                    Rows per page:
                    <select
                        className="bg-transparent border-none ml-1 outline-none cursor-pointer"
                        value={rowsPerPage}
                        onChange={onRowsPerPageChange}
                    >
                        {rowsPerPageOptions.map((val) => (
                            <option key={val} value={val}>
                                {val}
                            </option>
                        ))}
                    </select>
                </label>
                {fetchUrl && (
                    <Button
                        size="sm"
                        variant="flat"
                        isLoading={isLoading}
                        onPress={list.reload}
                    >
                        Refresh
                    </Button>
                )}
            </div>
        </div>
    );

    const bottomContent = (
        <div className="py-2 px-2 flex justify-between items-center">
            <Pagination
                isCompact
                showControls
                showShadow
                color="default"
                page={page}
                total={pages}
                onChange={setPage}
            />
            <div className="hidden sm:flex w-[30%] justify-end gap-2">
                <Button isDisabled={pages === 1} size="sm" variant="flat" onPress={onPreviousPage}>
                    Previous
                </Button>
                <Button isDisabled={pages === 1} size="sm" variant="flat" onPress={onNextPage}>
                    Next
                </Button>
            </div>
        </div>
    );

    return (
        <Table
            isHeaderSticky
            aria-label={title}
            classNames={{ wrapper: "max-h-[500px]" }}
            topContent={props.topContent ?? topContent}
            topContentPlacement={props.topContentPlacement ?? "outside"}
            bottomContent={bottomContent}
            sortDescriptor={list.sortDescriptor}
            onSortChange={list.sort}
            {...props}
        >
            <TableHeader columns={columns}>
                {(col) => (
                    <TableColumn
                        key={col.uid}
                        allowsSorting={col.sortable}
                        align={col.uid === "actions" ? "center" : "start"}
                    >
                        {col.name}
                    </TableColumn>
                )}
            </TableHeader>

            <TableBody
                isLoading={isLoading}
                emptyContent="No data available"
                items={paginatedItems}
            >
                {(item) => {
                    const itemIndex = paginatedItems.indexOf(item) + start;
                    return (
                        <TableRow key={item.id ?? item.key ?? JSON.stringify(item)}>
                            {(columnKey) => (
                                <TableCell>
                                    {resolvedRenderCell(item, columnKey, itemIndex)}
                                </TableCell>
                            )}
                        </TableRow>
                    );
                }}
            </TableBody>
        </Table>
    );
}
