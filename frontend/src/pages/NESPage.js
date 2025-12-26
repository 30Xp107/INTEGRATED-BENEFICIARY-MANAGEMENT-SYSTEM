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
import { Plus, Search, Edit, Trash2, FileText, CheckCircle, XCircle } from "lucide-react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const getCurrentFrmPeriod = () => {
  const now = new Date();
  return `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
};

const NESPage = () => {
  const { api, isAdmin } = useAuth();
  const [nesRecords, setNesRecords] = useState([]);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [frmFilter, setFrmFilter] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingNes, setEditingNes] = useState(null);
  const [formData, setFormData] = useState({
    beneficiary_id: "",
    hhid: "",
    frm_period: getCurrentFrmPeriod(),
    attendance: "",
    reason: "",
    date_recorded: new Date().toISOString().split("T")[0],
  });

  useEffect(() => {
    Promise.all([fetchNesRecords(), fetchBeneficiaries()]);
  }, []);

  const fetchNesRecords = async () => {
    try {
      const response = await api.get("/nes");
      setNesRecords(response.data);
    } catch (error) {
      toast.error("Failed to load NES records");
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
    setEditingNes(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingNes) {
        await api.put(`/nes/${editingNes.id}`, {
          attendance: formData.attendance,
          reason: formData.reason,
          date_recorded: formData.date_recorded,
        });
        toast.success("NES record updated successfully");
      } else {
        await api.post("/nes", formData);
        toast.success("NES record created successfully");
      }
      fetchNesRecords();
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Operation failed");
    }
  };

  const handleEdit = (nes) => {
    setEditingNes(nes);
    setFormData({
      beneficiary_id: nes.beneficiary_id,
      hhid: nes.hhid,
      frm_period: nes.frm_period,
      attendance: nes.attendance,
      reason: nes.reason || "",
      date_recorded: nes.date_recorded,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    try {
      await api.delete(`/nes/${id}`);
      toast.success("NES record deleted");
      fetchNesRecords();
    } catch (error) {
      toast.error("Failed to delete NES record");
    }
  };

  const filteredRecords = nesRecords.filter((r) => {
    const matchesSearch = r.hhid.toLowerCase().includes(search.toLowerCase());
    const matchesFrm = frmFilter ? r.frm_period === frmFilter : true;
    return matchesSearch && matchesFrm;
  });

  const uniqueFrmPeriods = [...new Set(nesRecords.map((r) => r.frm_period))];

  return (
    <div className="space-y-6" data-testid="nes-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">NES Tracking</h1>
          <p className="text-slate-500">Nutrition Education Session attendance records</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button data-testid="add-nes-btn" className="bg-emerald-700 hover:bg-emerald-800">
              <Plus className="w-4 h-4 mr-2" />
              Add NES Record
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingNes ? "Edit NES Record" : "Record NES Attendance"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingNes && (
                <div className="space-y-2">
                  <Label htmlFor="beneficiary">Beneficiary *</Label>
                  <Select
                    value={formData.beneficiary_id}
                    onValueChange={handleBeneficiarySelect}
                  >
                    <SelectTrigger data-testid="nes-beneficiary">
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
              {editingNes && (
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
                  disabled={!!editingNes}
                >
                  <SelectTrigger data-testid="nes-frm-period">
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
                  <SelectTrigger data-testid="nes-attendance">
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
                    data-testid="nes-reason"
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
                  data-testid="nes-date"
                  value={formData.date_recorded}
                  onChange={(e) => setFormData((prev) => ({ ...prev, date_recorded: e.target.value }))}
                  required
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => { setIsDialogOpen(false); resetForm(); }}>
                  Cancel
                </Button>
                <Button type="submit" data-testid="nes-submit-btn" className="bg-emerald-700 hover:bg-emerald-800">
                  {editingNes ? "Update" : "Save"} Record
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
                data-testid="nes-search"
                placeholder="Search by HHID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={frmFilter} onValueChange={(v) => setFrmFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-full sm:w-48" data-testid="nes-frm-filter">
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
            <FileText className="w-5 h-5 text-emerald-600" />
            NES Records ({filteredRecords.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="spinner" />
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No NES records found</p>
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
                  {filteredRecords.map((r) => (
                    <TableRow key={r.id} data-testid={`nes-row-${r.id}`}>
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
                            data-testid={`edit-nes-${r.id}`}
                            onClick={() => handleEdit(r)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              data-testid={`delete-nes-${r.id}`}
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

export default NESPage;
