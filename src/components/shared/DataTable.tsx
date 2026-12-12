import type * as React from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export interface DataTableColumn<T> {
  key: string
  header: string
  className?: string
  cell: (item: T) => React.ReactNode
}

export interface DataTableProps<T> {
  data: readonly T[]
  columns: readonly DataTableColumn<T>[]
  getRowKey: (item: T) => string
  onRowClick?: (item: T) => void
  selectedKey?: string | null
  emptyState: React.ReactNode
  caption?: string
}

export function DataTable<T>({
  data,
  columns,
  getRowKey,
  onRowClick,
  selectedKey,
  emptyState,
  caption,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return <>{emptyState}</>
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <Table>
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => (
              <TableHead key={column.key} className={column.className}>
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item) => {
            const key = getRowKey(item)
            const isSelected = selectedKey === key
            return (
              <TableRow
                key={key}
                data-selected={isSelected ? 'true' : undefined}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                className={cn(onRowClick ? 'cursor-pointer' : undefined)}
              >
                {columns.map((column) => (
                  <TableCell key={column.key} className={column.className}>
                    {column.cell(item)}
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
