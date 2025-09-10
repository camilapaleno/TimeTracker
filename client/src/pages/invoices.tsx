import { useState } from "react";
import { MoreHorizontal, FileText, Calendar, DollarSign, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import type { Invoice, InvoiceWithDetails } from "@shared/schema";
import { format } from "date-fns";

export default function Invoices() {
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Fetch invoices
  const { data: invoices = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  // Fetch invoice details when modal is opened
  const { data: invoiceDetails } = useQuery<InvoiceWithDetails>({
    queryKey: ["/api/invoices", selectedInvoice?.id],
    enabled: !!selectedInvoice?.id && isDetailModalOpen,
  });

  const handleViewInvoice = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setIsDetailModalOpen(true);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatHours = (hours: number) => {
    const wholeHours = Math.floor(hours);
    const minutes = Math.round((hours - wholeHours) * 60);
    return `${wholeHours}:${minutes.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full" data-testid="invoices-page">
      <div className="flex-1 p-6 overflow-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold" data-testid="page-title">Invoices</h1>
          <p className="text-muted-foreground mt-1">View and manage your generated invoices</p>
        </div>

        {/* Invoices Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full" data-testid="invoices-table">
              <thead className="border-b border-card-border">
                <tr className="text-left">
                  <th className="p-4 font-medium text-muted-foreground">INVOICE #</th>
                  <th className="p-4 font-medium text-muted-foreground">INVOICE DATE</th>
                  <th className="p-4 font-medium text-muted-foreground">DUE DATE</th>
                  <th className="p-4 font-medium text-muted-foreground">BILLED TO</th>
                  <th className="p-4 font-medium text-muted-foreground">TOTAL HOURS</th>
                  <th className="p-4 font-medium text-muted-foreground">TOTAL AMOUNT</th>
                  <th className="p-4 font-medium text-muted-foreground">STATUS</th>
                  <th className="p-4"></th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      Loading invoices...
                    </td>
                  </tr>
                ) : invoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      <div className="flex flex-col items-center space-y-2">
                        <FileText className="w-8 h-8 text-muted-foreground" />
                        <p>No invoices found</p>
                        <p className="text-sm">Create your first invoice from the Reports page</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  invoices.map((invoice) => {
                    const isOverdue = new Date(invoice.dueDate) < new Date();
                    const isPaid = false; // This would come from a payment status field in a real app
                    
                    return (
                      <tr 
                        key={invoice.id} 
                        className="border-b border-card-border hover:bg-muted/50 cursor-pointer" 
                        onClick={() => handleViewInvoice(invoice)}
                        data-testid={`invoice-row-${invoice.id}`}
                      >
                        <td className="p-4 font-medium">{invoice.invoiceNumber}</td>
                        <td className="p-4">{format(new Date(invoice.invoiceDate), "MM/dd/yyyy")}</td>
                        <td className="p-4">
                          <span className={isOverdue && !isPaid ? "text-destructive" : ""}>
                            {format(new Date(invoice.dueDate), "MM/dd/yyyy")}
                          </span>
                        </td>
                        <td className="p-4">{invoice.billedTo}</td>
                        <td className="p-4">{formatHours(invoice.totalHours)}</td>
                        <td className="p-4 font-semibold">{formatCurrency(invoice.totalAmount)}</td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            isPaid 
                              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                              : isOverdue
                              ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                              : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                          }`}>
                            {isPaid ? "Paid" : isOverdue ? "Overdue" : "Pending"}
                          </span>
                        </td>
                        <td className="p-4">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.stopPropagation();
                              // Handle actions menu
                            }}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Invoice Detail Modal */}
      <Dialog open={isDetailModalOpen} onOpenChange={setIsDetailModalOpen}>
        <DialogContent className="max-w-2xl" data-testid="invoice-detail-modal">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <FileText className="w-5 h-5" />
              <span>Invoice {selectedInvoice?.invoiceNumber}</span>
            </DialogTitle>
          </DialogHeader>

          {selectedInvoice && (
            <div className="space-y-6">
              {/* Invoice Header */}
              <div className="grid grid-cols-2 gap-6">
                <Card className="p-4">
                  <div className="flex items-center space-x-2 mb-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Invoice Details</span>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div>Invoice Date: {format(new Date(selectedInvoice.invoiceDate), "MMMM d, yyyy")}</div>
                    <div>Due Date: {format(new Date(selectedInvoice.dueDate), "MMMM d, yyyy")}</div>
                    <div>Created: {format(new Date(selectedInvoice.createdAt), "MMMM d, yyyy")}</div>
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center space-x-2 mb-2">
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Billed To</span>
                  </div>
                  <div className="text-sm">
                    {selectedInvoice.billedTo}
                  </div>
                </Card>
              </div>

              {/* Invoice Description */}
              {selectedInvoice.description && (
                <Card className="p-4">
                  <div className="text-sm font-medium mb-2">Description</div>
                  <div className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {selectedInvoice.description}
                  </div>
                </Card>
              )}

              {/* Time Entries */}
              {invoiceDetails && invoiceDetails.timeEntries.length > 0 && (
                <Card className="p-4">
                  <div className="text-sm font-medium mb-3">Time Entries</div>
                  <div className="space-y-2">
                    {invoiceDetails.timeEntries.map((entry) => (
                      <div key={entry.id} className="flex justify-between items-start py-2 border-b border-card-border last:border-b-0">
                        <div className="flex-1">
                          <div className="text-sm font-medium">{entry.description || "No description"}</div>
                          <div className="text-xs text-muted-foreground">
                            {format(new Date(entry.startTime), "MMM d, yyyy")} • {entry.project?.name || "No project"}
                          </div>
                        </div>
                        <div className="text-right text-sm">
                          <div>{formatHours((entry.duration || 0) / 3600)}</div>
                          {entry.hourlyRate && (
                            <div className="text-xs text-muted-foreground">
                              @ ${entry.hourlyRate}/hr
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Invoice Summary */}
              <Card className="p-4 bg-muted/50">
                <div className="flex items-center space-x-2 mb-3">
                  <DollarSign className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Invoice Summary</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-muted-foreground">Total Hours:</div>
                    <div className="font-medium">{formatHours(selectedInvoice.totalHours)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Total Amount:</div>
                    <div className="text-lg font-bold">{formatCurrency(selectedInvoice.totalAmount)}</div>
                  </div>
                </div>
              </Card>

              {/* Actions */}
              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" data-testid="button-download-invoice">
                  Download PDF
                </Button>
                <Button data-testid="button-send-invoice">
                  Send Invoice
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
