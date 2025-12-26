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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Trash2, MapPin, Building, Home } from "lucide-react";

const AreasPage = () => {
  const { api } = useAuth();
  const [areas, setAreas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    type: "",
    parent_id: "",
  });

  useEffect(() => {
    fetchAreas();
  }, []);

  const fetchAreas = async () => {
    try {
      const response = await api.get("/areas");
      setAreas(response.data);
    } catch (error) {
      toast.error("Failed to load areas");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/areas", formData);
      toast.success("Area created successfully");
      fetchAreas();
      setIsDialogOpen(false);
      setFormData({ name: "", type: "", parent_id: "" });
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create area");
    }
  };

  const handleDelete = async (areaId) => {
    if (!window.confirm("Are you sure you want to delete this area?")) return;
    try {
      await api.delete(`/areas/${areaId}`);
      toast.success("Area deleted");
      fetchAreas();
    } catch (error) {
      toast.error("Failed to delete area");
    }
  };

  const filteredAreas = areas.filter((area) =>
    typeFilter ? area.type === typeFilter : true
  );

  const getTypeIcon = (type) => {
    switch (type) {
      case "province":
        return <Building className="w-4 h-4" />;
      case "municipality":
        return <MapPin className="w-4 h-4" />;
      case "barangay":
        return <Home className="w-4 h-4" />;
      default:
        return <MapPin className="w-4 h-4" />;
    }
  };

  const getTypeBadgeColor = (type) => {
    switch (type) {
      case "province":
        return "bg-violet-100 text-violet-700 border-violet-200";
      case "municipality":
        return "bg-sky-100 text-sky-700 border-sky-200";
      case "barangay":
        return "bg-emerald-100 text-emerald-700 border-emerald-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getParentAreas = (type) => {
    if (type === "municipality") {
      return areas.filter((a) => a.type === "province");
    } else if (type === "barangay") {
      return areas.filter((a) => a.type === "municipality");
    }
    return [];
  };

  const getParentName = (parentId) => {
    const parent = areas.find((a) => a.id === parentId);
    return parent?.name || "-";
  };

  return (
    <div className="space-y-6" data-testid="areas-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Area Management</h1>
          <p className="text-slate-500">Manage provinces, municipalities, and barangays</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-area-btn" className="bg-emerald-700 hover:bg-emerald-800">
              <Plus className="w-4 h-4 mr-2" />
              Add Area
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add New Area</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Area Name *</Label>
                <Input
                  id="name"
                  data-testid="area-name"
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter area name"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Area Type *</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, type: value, parent_id: "" }))}
                >
                  <SelectTrigger data-testid="area-type">
                    <SelectValue placeholder="Select area type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="province">Province</SelectItem>
                    <SelectItem value="municipality">Municipality</SelectItem>
                    <SelectItem value="barangay">Barangay</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(formData.type === "municipality" || formData.type === "barangay") && (
                <div className="space-y-2">
                  <Label htmlFor="parent">Parent Area</Label>
                  <Select
                    value={formData.parent_id}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, parent_id: value }))}
                  >
                    <SelectTrigger data-testid="area-parent">
                      <SelectValue placeholder="Select parent area" />
                    </SelectTrigger>
                    <SelectContent>
                      {getParentAreas(formData.type).map((area) => (
                        <SelectItem key={area.id} value={area.id}>
                          {area.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="flex justify-end gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsDialogOpen(false);
                    setFormData({ name: "", type: "", parent_id: "" });
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" data-testid="area-submit-btn" className="bg-emerald-700 hover:bg-emerald-800">
                  Add Area
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filter */}
      <Card className="border-stone-200 shadow-sm">
        <CardContent className="p-4">
          <div className="flex gap-4">
            <Select value={typeFilter || "all"} onValueChange={(v) => setTypeFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-48" data-testid="areas-type-filter">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="province">Provinces</SelectItem>
                <SelectItem value="municipality">Municipalities</SelectItem>
                <SelectItem value="barangay">Barangays</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-stone-200 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-600" />
            Areas ({filteredAreas.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="spinner" />
            </div>
          ) : filteredAreas.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <MapPin className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No areas found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-stone-100">
                    <TableHead className="font-semibold text-slate-600">Name</TableHead>
                    <TableHead className="font-semibold text-slate-600">Type</TableHead>
                    <TableHead className="font-semibold text-slate-600">Parent</TableHead>
                    <TableHead className="font-semibold text-slate-600">Created</TableHead>
                    <TableHead className="font-semibold text-slate-600 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAreas.map((area) => (
                    <TableRow key={area.id} data-testid={`area-row-${area.id}`}>
                      <TableCell className="font-medium">{area.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getTypeBadgeColor(area.type)}>
                          {getTypeIcon(area.type)}
                          <span className="ml-1 capitalize">{area.type}</span>
                        </Badge>
                      </TableCell>
                      <TableCell>{getParentName(area.parent_id)}</TableCell>
                      <TableCell className="text-slate-500">
                        {new Date(area.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          data-testid={`delete-area-${area.id}`}
                          className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                          onClick={() => handleDelete(area.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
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

export default AreasPage;
