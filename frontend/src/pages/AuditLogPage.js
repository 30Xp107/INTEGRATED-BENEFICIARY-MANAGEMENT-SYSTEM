import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ClipboardList, Plus, Edit, Trash2, ArrowRight } from "lucide-react";

const AuditLogPage = () => {
  const { api } = useAuth();
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState("");

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      const response = await api.get("/audit-logs?limit=200");
      setLogs(response.data);
    } catch (error) {
      toast.error("Failed to load audit logs");
    } finally {
      setIsLoading(false);
    }
  };

  const filteredLogs = logs.filter((log) =>
    moduleFilter ? log.module === moduleFilter : true
  );

  const getActionBadge = (action) => {
    switch (action) {
      case "CREATE":
        return (
          <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-200">
            <Plus className="w-3 h-3 mr-1" />
            Create
          </Badge>
        );
      case "UPDATE":
        return (
          <Badge variant="outline" className="bg-sky-100 text-sky-700 border-sky-200">
            <Edit className="w-3 h-3 mr-1" />
            Update
          </Badge>
        );
      case "DELETE":
        return (
          <Badge variant="outline" className="bg-rose-100 text-rose-700 border-rose-200">
            <Trash2 className="w-3 h-3 mr-1" />
            Delete
          </Badge>
        );
      default:
        return <Badge variant="outline">{action}</Badge>;
    }
  };

  const getModuleBadge = (module) => {
    const colors = {
      beneficiaries: "bg-violet-100 text-violet-700 border-violet-200",
      redemptions: "bg-amber-100 text-amber-700 border-amber-200",
      nes: "bg-teal-100 text-teal-700 border-teal-200",
      users: "bg-slate-100 text-slate-700 border-slate-200",
      areas: "bg-pink-100 text-pink-700 border-pink-200",
    };
    return (
      <Badge variant="outline" className={colors[module] || "bg-slate-100 text-slate-700 border-slate-200"}>
        {module}
      </Badge>
    );
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString(),
    };
  };

  const uniqueModules = [...new Set(logs.map((log) => log.module))];

  return (
    <div className="space-y-6" data-testid="audit-log-page">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Audit Trail</h1>
        <p className="text-slate-500">Track all changes made to the system</p>
      </div>

      {/* Filter */}
      <Card className="border-stone-200 shadow-sm">
        <CardContent className="p-4">
          <div className="flex gap-4">
            <Select value={moduleFilter || "all"} onValueChange={(v) => setModuleFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-48" data-testid="audit-module-filter">
                <SelectValue placeholder="All Modules" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modules</SelectItem>
                {uniqueModules.map((module) => (
                  <SelectItem key={module} value={module}>
                    {module}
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
            <ClipboardList className="w-5 h-5 text-emerald-600" />
            Audit Logs ({filteredLogs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="spinner" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <ClipboardList className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No audit logs found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-stone-100">
                    <TableHead className="font-semibold text-slate-600">Timestamp</TableHead>
                    <TableHead className="font-semibold text-slate-600">User</TableHead>
                    <TableHead className="font-semibold text-slate-600">Action</TableHead>
                    <TableHead className="font-semibold text-slate-600">Module</TableHead>
                    <TableHead className="font-semibold text-slate-600">Record ID</TableHead>
                    <TableHead className="font-semibold text-slate-600">Changes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => {
                    const { date, time } = formatTimestamp(log.timestamp);
                    return (
                      <TableRow key={log.id} data-testid={`audit-row-${log.id}`}>
                        <TableCell>
                          <div className="text-sm">
                            <div className="font-medium text-slate-800">{date}</div>
                            <div className="text-slate-500">{time}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div className="font-medium text-slate-800">{log.user_name}</div>
                            <div className="text-slate-500 capitalize">{log.user_role}</div>
                          </div>
                        </TableCell>
                        <TableCell>{getActionBadge(log.action)}</TableCell>
                        <TableCell>{getModuleBadge(log.module)}</TableCell>
                        <TableCell className="font-mono text-xs text-slate-500">
                          {log.record_id.substring(0, 8)}...
                        </TableCell>
                        <TableCell>
                          {log.field_name ? (
                            <div className="text-sm">
                              <div className="font-medium text-slate-700">{log.field_name}</div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="text-rose-600 line-through">
                                  {log.old_value || "(empty)"}
                                </span>
                                <ArrowRight className="w-3 h-3 text-slate-400" />
                                <span className="text-emerald-600">
                                  {log.new_value || "(empty)"}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AuditLogPage;
