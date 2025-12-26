import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Search, Edit, Trash2, Calendar, CheckCircle, XCircle } from "lucide-react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const getCurrentFrmPeriod = () => {
  const now = new Date();
  return `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
};

const RedemptionPage = () => {
  const { api, isAdmin } = useAuth();
  const [redemptions, setRedemptions] = useState([]);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [frmFilter, setFrmFilter] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRedemption, setEditingRedemption] = useState(null);
  const [formData, setFormData] = useState({
    beneficiary_id: "",
    hhid: "",
    frm_period: getCurrentFrmPeriod(),
    attendance: "",
    reason: "",
    date_recorded: new Date().toISOString().split("T")[0],
  });

  useEffect(() => {
    Promise.all([fetchRedemptions(), fetchBeneficiaries()]);
  }, []);

  const fetchRedemptions = async () => {
    try {
      const response = await api.get("/redemptions");
      setRedemptions(response.data);
    } catch (error) {
      toast.error("Failed to load redemptions");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchBeneficiaries = async () => {
    try {
      const response = await api.get("/beneficiaries");
      setBeneficiaries(response.data);
    } catch (error) {
      console.error("Failed to load beneficiaries");
    }
  };

  const handleBeneficiarySelect = (beneficiaryId) => {
    const beneficiary = beneficiaries.find((b) => b.id === beneficiaryId);
    if (beneficiary) {
      setFormData((prev) => ({
        ...prev,
        beneficiary_id: beneficiaryId,
        hhid: beneficiary.hhid,
      }));
    }
  };

  const resetForm = () => {
    setFormData({
      beneficiary_id: "",
      hhid: "",
      frm_period: getCurrentFrmPeriod(),
      attendance: "",
      reason: "",
      date_recorded: new Date().toISOString().split("T")[0],
    });
    setEditingRedemption(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingRedemption) {
        await api.put(`/redemptions/${editingRedemption.id}`, {
          attendance: formData.attendance,
          reason: formData.reason,
          date_recorded: formData.date_recorded,
        });
        toast.success("Redemption updated successfully");
      } else {
        await api.post("/redemptions", formData);
        toast.success("Redemption recorded successfully");
      }
      fetchRedemptions();
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Operation failed");
    }
  };

  const handleEdit = (redemption) => {
    setEditingRedemption(redemption);
    setFormData({
      beneficiary_id: redemption.beneficiary_id,
      hhid: redemption.hhid,
      frm_period: redemption.frm_period,
      attendance: redemption.attendance,
      reason: redemption.reason || "",
      date_recorded: redemption.date_recorded,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    try {
      await api.delete(`/redemptions/${id}`);
      toast.success("Redemption deleted");
      fetchRedemptions();
    } catch (error) {
      toast.error("Failed to delete redemption");
    }
  };

  const filteredRedemptions = redemptions.filter((r) => {
    const matchesSearch = r.hhid.toLowerCase().includes(search.toLowerCase());
    const matchesFrm = frmFilter ? r.frm_period === frmFilter : true;
    return matchesSearch && matchesFrm;
  });

  const uniqueFrmPeriods = [...new Set(redemptions.map((r) => r.frm_period))];

  return (
    <div className="space-y-6" data-testid="redemption-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Redemption Tracking</h1>
          <p className="text-slate-500">Monthly redemption attendance records</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button data-testid="add-redemption-btn" className="bg-emerald-700 hover:bg-emerald-800">
              <Plus className="w-4 h-4 mr-2" />
              Add Redemption
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingRedemption ? "Edit Redemption" : "Record Redemption"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingRedemption && (
                <div className="space-y-2">
                  <Label htmlFor="beneficiary">Beneficiary *</Label>
                  <Select
                    value={formData.beneficiary_id}
                    onValueChange={handleBeneficiarySelect}
                  >
                    <SelectTrigger data-testid="redemption-beneficiary">
                      <SelectValue placeholder="Select beneficiary" />
                    </SelectTrigger>
                    <SelectContent>
                      {beneficiaries.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.hhid} - {b.last_name}, {b.first_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {editingRedemption && (
                <div className="p-3 bg-stone-50 rounded-lg">
                  <p className="text-sm text-slate-500">HHID</p>
                  <p className="font-mono font-medium">{formData.hhid}</p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="frm_period">FRM Period *</Label>
                <Select
                  value={formData.frm_period}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, frm_period: value }))}
                  disabled={!!editingRedemption}
                >
                  <SelectTrigger data-testid="redemption-frm-period">
                    <SelectValue placeholder="Select period" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((month) => (
                      <SelectItem key={month} value={`${month} 2025`}>
                        {month} 2025
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="attendance">Attendance *</Label>
                <Select
                  value={formData.attendance}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, attendance: value }))}
                >
                  <SelectTrigger data-testid="redemption-attendance">
                    <SelectValue placeholder="Select attendance" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="present">Present</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {formData.attendance === "absent" && (
                <div className="space-y-2">
                  <Label htmlFor="reason">Reason for Absence</Label>
                  <Textarea
                    id="reason"
                    data-testid="redemption-reason"
                    value={formData.reason}
                    onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
                    placeholder="Enter reason..."
                    rows={3}
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="date_recorded">Date Recorded *</Label>
                <Input
                  id="date_recorded"
                  type="date"
                  data-testid="redemption-date"
                  value={formData.date_recorded}
                  onChange={(e) => setFormData((prev) => ({ ...prev, date_recorded: e.target.value }))}
                  required
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => { setIsDialogOpen(false); resetForm(); }}>
                  Cancel
                </Button>
                <Button type="submit" data-testid="redemption-submit-btn" className="bg-emerald-700 hover:bg-emerald-800">
                  {editingRedemption ? "Update" : "Save"} Record
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card className="border-stone-200 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                data-testid="redemption-search"
                placeholder="Search by HHID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={frmFilter} onValueChange={(v) => setFrmFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-full sm:w-48" data-testid="redemption-frm-filter">
                <SelectValue placeholder="All FRM Periods" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All FRM Periods</SelectItem>
                {uniqueFrmPeriods.map((period) => (
                  <SelectItem key={period} value={period}>
                    {period}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-stone-200 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-600" />
            Redemption Records ({filteredRedemptions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="spinner" />
            </div>
          ) : filteredRedemptions.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No redemption records found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-stone-100">
                    <TableHead className="font-semibold text-slate-600">HHID</TableHead>
                    <TableHead className="font-semibold text-slate-600">FRM Period</TableHead>
                    <TableHead className="font-semibold text-slate-600">Attendance</TableHead>
                    <TableHead className="font-semibold text-slate-600">Reason</TableHead>
                    <TableHead className="font-semibold text-slate-600">Date Recorded</TableHead>
                    <TableHead className="font-semibold text-slate-600 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRedemptions.map((r) => (
                    <TableRow key={r.id} data-testid={`redemption-row-${r.id}`}>
                      <TableCell className="font-mono text-sm">{r.hhid}</TableCell>
                      <TableCell>{r.frm_period}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={r.attendance === "present" ? "badge-present" : "badge-absent"}
                        >
                          {r.attendance === "present" ? (
                            <CheckCircle className="w-3 h-3 mr-1" />
                          ) : (
                            <XCircle className="w-3 h-3 mr-1" />
                          )}
                          {r.attendance}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{r.reason || "-"}</TableCell>
                      <TableCell>{r.date_recorded}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            data-testid={`edit-redemption-${r.id}`}
                            onClick={() => handleEdit(r)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              data-testid={`delete-redemption-${r.id}`}
                              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                              onClick={() => handleDelete(r.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default RedemptionPage;
