"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, ExternalLink } from "lucide-react";
import type { FilterCarsRequest, CarListing } from "@/lib/types";

interface DataTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FilterCarsRequest;
  title: string;
}

export function DataTableModal({
  isOpen,
  onClose,
  filters,
  title,
}: DataTableModalProps) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["filter-cars", filters],
    queryFn: () => api.filterCars(filters, 100, 0),
    enabled: isOpen,
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[95vw] sm:max-w-[95vw] w-[95vw] max-h-[95vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {data && (
            <DialogDescription>
              Showing {data.listings.length} of {data.total_count} listings
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="flex-1 overflow-auto border rounded-md">
          {isLoading && (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">
              Failed to load listings
            </div>
          )}

          {data && data.listings.length === 0 && (
            <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">
              No listings found
            </div>
          )}

          {data && data.listings.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[300px]">Title</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Year</TableHead>
                  <TableHead className="text-right">Mileage</TableHead>
                  <TableHead>Fuel</TableHead>
                  <TableHead>Transmission</TableHead>
                  <TableHead className="text-right">Power</TableHead>
                  <TableHead className="w-[100px]">Link</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.listings.map((car: CarListing, idx: number) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium max-w-[300px] truncate">
                      {car.title}
                    </TableCell>
                    <TableCell className="text-right">
                      {car.price?.toLocaleString()} Kč
                    </TableCell>
                    <TableCell className="text-right">{car.year}</TableCell>
                    <TableCell className="text-right">
                      {car.mileage?.toLocaleString()} km
                    </TableCell>
                    <TableCell>{car.fuel_type || "-"}</TableCell>
                    <TableCell>{car.transmission || "-"}</TableCell>
                    <TableCell className="text-right">
                      {car.power ? `${car.power} kW` : "-"}
                    </TableCell>
                    <TableCell>
                      {car.url ? (
                        <a
                          href={car.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          View
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
