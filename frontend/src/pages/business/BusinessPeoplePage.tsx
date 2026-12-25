import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  Copy,
  Eye,
  Loader2,
  MailPlus,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { useOutletContext, useSearchParams } from "react-router-dom";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  bulkImportMembers,
  createDepartment,
  createInvitation,
  createOrganizationMember,
  createTeam,
  deleteDepartment,
  deleteTeam,
  fetchDepartments,
  fetchInvitations,
  fetchMemberDetail,
  fetchOrganizationMembers,
  fetchTeams,
  resendInvitation,
  revokeInvitation,
  updateOrganizationMember,
  updateOrganizationProfile,
  updateTeam,
  type DepartmentRecord,
  type MemberDetailResponse,
  type OrganizationInvitationRecord,
  type OrganizationMemberRecord,
  type OrgRole,
  type TeamRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";

export function BusinessPeoplePage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveTabFromParam = (
    raw: string | null
  ): "employees" | "invitations" | "departments" | "organization" => {
    if (raw === "invitations") return "invitations";
    if (raw === "groups" || raw === "departments") return "departments";
    if (raw === "organization") return "organization";
    return "employees";
  };

  const [activeTab, setActiveTab] = useState<
    "employees" | "invitations" | "departments" | "organization"
  >(() => resolveTabFromParam(searchParams.get("tab")));

  useEffect(() => {
    setActiveTab(resolveTabFromParam(searchParams.get("tab")));
  }, [searchParams]);

  const switchTab = (
    tab: "employees" | "invitations" | "departments" | "organization"
  ) => {
    setActiveTab(tab);
    const paramValue =
      tab === "employees" ? "users" : tab === "departments" ? "groups" : tab;
    setSearchParams({ tab: paramValue }, { replace: true });
  };

  const [members, setMembers] = useState<OrganizationMemberRecord[]>([]);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [invitations, setInvitations] = useState<OrganizationInvitationRecord[]>([]);

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Employee Detail Modal/Panel state
  const [selectedMemberDetail, setSelectedMemberDetail] =
    useState<MemberDetailResponse | null>(null);
  const [editRole, setEditRole] = useState<OrgRole>("employee");
  const [editDept, setEditDept] = useState("");
  const [editTeam, setEditTeam] = useState("");
  const [editJobTitle, setEditJobTitle] = useState("");
  const [savingMember, setSavingMember] = useState(false);

  // Direct Add Employee form state
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [newEmpEmail, setNewEmpEmail] = useState("");
  const [newEmpName, setNewEmpName] = useState("");
  const [newEmpPassword, setNewEmpPassword] = useState("");
  const [newEmpRole, setNewEmpRole] = useState<OrgRole>("employee");
  const [newEmpDept, setNewEmpDept] = useState("");
  const [newEmpTeam, setNewEmpTeam] = useState("");
  const [newEmpJobTitle, setNewEmpJobTitle] = useState("");
  const [addingEmployee, setAddingEmployee] = useState(false);

  // Invite form state
  const [invEmail, setInvEmail] = useState("");
  const [invName, setInvName] = useState("");
  const [invRole, setInvRole] = useState<OrgRole>("employee");
  const [invDept, setInvDept] = useState("");
  const [invTeam, setInvTeam] = useState("");
  const [invJobTitle, setInvJobTitle] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);

  // Department & Team forms
  const [deptName, setDeptName] = useState("");
  const [deptHead, setDeptHead] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamDept, setTeamDept] = useState("");
  const [teamLead, setTeamLead] = useState("");
  const [editingTeam, setEditingTeam] = useState<TeamRecord | null>(null);
  const [editTeamSeatLimit, setEditTeamSeatLimit] = useState("");
  const [editTeamLead, setEditTeamLead] = useState("");
  const [groupAssignMemberId, setGroupAssignMemberId] = useState("");

  // CSV Bulk Import state
  const [csvText, setCsvText] = useState("");
  const [bulkImporting, setBulkImporting] = useState(false);

  // Org Profile form
  const [orgName, setOrgName] = useState(ctx.organization?.name ?? "");
  const [orgLogo, setOrgLogo] = useState(ctx.organization?.logo_url ?? "");
  const [orgIndustry, setOrgIndustry] = useState(ctx.organization?.industry ?? "");
  const [orgSize, setOrgSize] = useState(ctx.organization?.company_size ?? "");
  const [orgWebsite, setOrgWebsite] = useState(ctx.organization?.website ?? "");
  const [orgDesc, setOrgDesc] = useState(ctx.organization?.description ?? "");
  const [savingOrg, setSavingOrg] = useState(false);

  const [deleteDeptTarget, setDeleteDeptTarget] = useState<DepartmentRecord | null>(null);
  const [deleteTeamTarget, setDeleteTeamTarget] = useState<TeamRecord | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mList, dList, tList, iList] = await Promise.all([
        fetchOrganizationMembers({
          search,
          department: deptFilter,
          team: teamFilter,
          is_active: statusFilter,
        }),
        fetchDepartments(),
        fetchTeams(),
        fetchInvitations(),
      ]);
      setMembers(mList);
      setDepartments(dList);
      setTeams(tList);
      setInvitations(iList);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load people data.");
    } finally {
      setLoading(false);
    }
  }, [deptFilter, search, statusFilter, teamFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleToggleMemberActive = async (member: OrganizationMemberRecord) => {
    try {
      await updateOrganizationMember(member.id, { is_active: !member.is_active });
      setFeedback(
        `${member.email} has been ${member.is_active ? "deactivated" : "activated"}.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update employee.");
    }
  };

  const handleInspectMember = async (memberId: string) => {
    try {
      const detail = await fetchMemberDetail(memberId);
      setSelectedMemberDetail(detail);
      setEditRole(detail.member.role);
      setEditDept(detail.member.department ?? "");
      setEditTeam(detail.member.team ?? "");
      setEditJobTitle(detail.member.job_title ?? "");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load employee history.");
    }
  };

  const handleSaveMemberUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMemberDetail) return;
    setSavingMember(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateOrganizationMember(selectedMemberDetail.member.id, {
        role: editRole,
        department: editDept || null,
        team: editTeam || null,
        job_title: editJobTitle.trim(),
      });
      setFeedback("Employee role and team assignment updated.");
      await loadAll();
      await handleInspectMember(selectedMemberDetail.member.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update employee.");
    } finally {
      setSavingMember(false);
    }
  };

  const handleAddEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEmpEmail.trim()) return;
    setAddingEmployee(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const created = await createOrganizationMember({
        email: newEmpEmail.trim(),
        full_name: newEmpName.trim(),
        password: newEmpPassword,
        role: newEmpRole,
        department: newEmpDept || null,
        team: newEmpTeam || null,
        job_title: newEmpJobTitle.trim(),
      });
      setNewEmpEmail("");
      setNewEmpName("");
      setNewEmpPassword("");
      setNewEmpJobTitle("");
      setShowAddEmployee(false);
      setFeedback(`Employee ${created.email} added to organization.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add employee.");
    } finally {
      setAddingEmployee(false);
    }
  };

  const handleSendInvitation = async (e: FormEvent) => {
    e.preventDefault();
    setSendingInvite(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const created = await createInvitation({
        email: invEmail.trim(),
        full_name: invName.trim(),
        role: invRole,
        department: invDept || null,
        team: invTeam || null,
        job_title: invJobTitle.trim(),
      });
      setInvEmail("");
      setInvName("");
      setInvJobTitle("");
      setFeedback(`Invitation sent to ${created.email}. Token: ${created.token}`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send invitation.");
    } finally {
      setSendingInvite(false);
    }
  };

  const handleCreateDept = async (e: FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) return;
    try {
      await createDepartment({ name: deptName.trim(), head_email: deptHead.trim() });
      setDeptName("");
      setDeptHead("");
      setFeedback("Department created.");
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create department.");
    }
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    try {
      await createTeam({
        name: teamName.trim(),
        department: teamDept || null,
        lead_email: teamLead.trim(),
      });
      setTeamName("");
      setTeamLead("");
      setFeedback("Team created.");
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create team.");
    }
  };

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);
    setErrorMsg(null);
    try {
      await updateOrganizationProfile({
        name: orgName.trim(),
        logo_url: orgLogo.trim(),
        industry: orgIndustry.trim(),
        company_size: orgSize.trim(),
        website: orgWebsite.trim(),
        description: orgDesc.trim(),
      });
      setFeedback("Organization profile updated.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update organization.");
    } finally {
      setSavingOrg(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Organization Management"
        title="People, Teams & Organization"
        description="Manage employees, send secure invitations, organize departments and teams, and configure company details."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => switchTab("invitations")}
            >
              <MailPlus className="size-4" />
              <span>Invite &amp; Bulk CSV</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                switchTab("employees");
                setShowAddEmployee((v) => !v);
              }}
            >
              <UserPlus className="size-4" />
              <span>Add Employee</span>
            </Button>
          </div>
        }
      />

      {feedback && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
        {[
          { id: "employees", label: `Manage Users (${members.length})` },
          { id: "invitations", label: `Invitations & CSV (${invitations.length})` },
          { id: "departments", label: `Groups & Departments (${teams.length}/${departments.length})` },
          ...(ctx.is_org_admin
            ? [{ id: "organization", label: "Organization Profile" }]
            : []),
        ].map((tab) => (
          <Button
            key={tab.id}
            type="button"
            size="sm"
            variant={activeTab === tab.id ? "default" : "outline"}
            onClick={() => switchTab(tab.id as typeof activeTab)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Tab 1: Employees Directory */}
      {activeTab === "employees" && (
        <div className="space-y-4">
          {showAddEmployee && (
            <Card className="border-[#DDD6FE] bg-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserPlus className="size-4 text-[#6D28D9]" />
                  <span>Add Employee Directly</span>
                </CardTitle>
                <CardDescription>
                  Onboard a new employee immediately with their work email and initial password.
                </CardDescription>
              </CardHeader>
              <form onSubmit={(e) => void handleAddEmployee(e)}>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="add-emp-email">Work Email</Label>
                      <Input
                        id="add-emp-email"
                        type="email"
                        value={newEmpEmail}
                        onChange={(e) => setNewEmpEmail(e.target.value)}
                        placeholder="employee@company.com"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="add-emp-name">Full Name</Label>
                      <Input
                        id="add-emp-name"
                        value={newEmpName}
                        onChange={(e) => setNewEmpName(e.target.value)}
                        placeholder="Jordan Lee"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="add-emp-pass">Initial Password</Label>
                      <Input
                        id="add-emp-pass"
                        type="password"
                        value={newEmpPassword}
                        onChange={(e) => setNewEmpPassword(e.target.value)}
                        placeholder="Min 8 chars (new accounts)"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="space-y-1">
                      <Label htmlFor="add-emp-role">Role</Label>
                      <Select
                        id="add-emp-role"
                        value={newEmpRole}
                        onChange={(e) => setNewEmpRole(e.target.value as OrgRole)}
                      >
                        <option value="employee">Employee</option>
                        <option value="group_admin">Group Admin</option>
                        <option value="manager">Team Manager</option>
                        {ctx.is_org_admin && (
                          <option value="org_admin">Organization Admin</option>
                        )}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="add-emp-dept">Department</Label>
                      <Select
                        id="add-emp-dept"
                        value={newEmpDept}
                        onChange={(e) => setNewEmpDept(e.target.value)}
                      >
                        <option value="">None</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="add-emp-team">Team</Label>
                      <Select
                        id="add-emp-team"
                        value={newEmpTeam}
                        onChange={(e) => setNewEmpTeam(e.target.value)}
                      >
                        <option value="">None</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="add-emp-job">Job Title</Label>
                      <Input
                        id="add-emp-job"
                        value={newEmpJobTitle}
                        onChange={(e) => setNewEmpJobTitle(e.target.value)}
                        placeholder="Software Engineer"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setShowAddEmployee(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={addingEmployee}>
                      {addingEmployee && <Loader2 className="animate-spin" />}
                      <span>Save Employee</span>
                    </Button>
                  </div>
                </CardContent>
              </form>
            </Card>
          )}
          <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <Card className="border-[#E2E8F0] bg-white">
              <CardContent className="grid gap-3 p-4 sm:grid-cols-5">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search employees..."
                    className="pl-9"
                  />
                </div>
                <Select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
                <Select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
                  <option value="all">All Teams</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
                <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All Statuses</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </Select>
              </CardContent>
            </Card>

            {loading ? (
              <Card className="p-6 text-center text-xs text-[#64748B]">
                Loading employee directory...
              </Card>
            ) : members.length === 0 ? (
              <Card className="p-6 text-center text-xs text-[#64748B]">
                No employees match the current filters.
              </Card>
            ) : (
              <div className="space-y-2.5">
                {members.map((m) => (
                  <Card key={m.id} className="border-[#E2E8F0] bg-white">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#171717]">
                            {m.full_name || m.email}
                          </span>
                          <Badge variant="brand" className="uppercase">
                            {m.role.replace("_", " ")}
                          </Badge>
                          <Badge variant={m.is_active ? "success" : "destructive"}>
                            {m.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#64748B]">
                          {m.email} · {m.department_name || "No Dept"} /{" "}
                          {m.team_name || "No Team"}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          {m.enrolled_courses_count} enrolled ·{" "}
                          {m.completed_courses_count} completed ·{" "}
                          {m.avg_progress_percent}% avg progress
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void handleInspectMember(m.id)}
                        >
                          <Eye className="size-3.5" />
                          <span>History</span>
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void handleToggleMemberActive(m)}
                        >
                          {m.is_active ? (
                            <UserX className="size-3.5 text-red-600" />
                          ) : (
                            <UserCheck className="size-3.5 text-emerald-600" />
                          )}
                          <span>{m.is_active ? "Deactivate" : "Activate"}</span>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Employee Learning History Side Panel */}
          <div className="lg:col-span-5">
            {selectedMemberDetail ? (
              <Card className="border-[#DDD6FE] bg-white">
                <CardHeader>
                  <CardTitle className="text-base">
                    {selectedMemberDetail.member.full_name ||
                      selectedMemberDetail.member.email}
                  </CardTitle>
                  <CardDescription>
                    {selectedMemberDetail.member.job_title || "Employee"} ·{" "}
                    {selectedMemberDetail.member.department_name || "No Dept"} /{" "}
                    {selectedMemberDetail.member.team_name || "No Team"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <form
                    onSubmit={(e) => void handleSaveMemberUpdate(e)}
                    className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                  >
                    <p className="font-bold text-[#171717]">
                      Access &amp; Placement
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        aria-label="Member role"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value as OrgRole)}
                      >
                        <option value="employee">Employee</option>
                        <option value="group_admin">Group Admin</option>
                        <option value="manager">Team Manager</option>
                        {ctx.is_org_admin && (
                          <option value="org_admin">Organization Admin</option>
                        )}
                      </Select>
                      <Input
                        aria-label="Job title"
                        value={editJobTitle}
                        onChange={(e) => setEditJobTitle(e.target.value)}
                        placeholder="Job title"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        aria-label="Member department"
                        value={editDept}
                        onChange={(e) => setEditDept(e.target.value)}
                      >
                        <option value="">No Department</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </Select>
                      <Select
                        aria-label="Member team"
                        value={editTeam}
                        onChange={(e) => setEditTeam(e.target.value)}
                      >
                        <option value="">No Team</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Button type="submit" size="xs" disabled={savingMember}>
                      {savingMember && <Loader2 className="animate-spin" />}
                      <span>Update Employee</span>
                    </Button>
                  </form>

                  <div>
                    <p className="font-bold text-[#171717] mb-2">
                      Enrolled Courses ({selectedMemberDetail.enrollments.length})
                    </p>
                    {selectedMemberDetail.enrollments.length === 0 ? (
                      <p className="text-[#64748B]">No enrollments yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedMemberDetail.enrollments.map((enr) => (
                          <div
                            key={enr.id}
                            className="flex items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5"
                          >
                            <span className="font-medium text-[#171717]">
                              {enr.course_title}
                            </span>
                            <Badge variant="brand">{enr.progress_percent}%</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="font-bold text-[#171717] mb-2">
                      Certificates ({selectedMemberDetail.certificates?.length ?? 0})
                    </p>
                    {!selectedMemberDetail.certificates ||
                    selectedMemberDetail.certificates.length === 0 ? (
                      <p className="text-[#64748B]">No certificates earned yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedMemberDetail.certificates.map((cert) => (
                          <div
                            key={cert.id}
                            className="flex items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5"
                          >
                            <span className="font-medium text-[#171717]">
                              {cert.course_title}
                            </span>
                            <Badge variant="success">Completed</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="font-bold text-[#171717] mb-2">
                      Recent Activity ({selectedMemberDetail.activities.length})
                    </p>
                    {selectedMemberDetail.activities.length === 0 ? (
                      <p className="text-[#64748B]">No activity recorded.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedMemberDetail.activities.slice(0, 6).map((act) => (
                          <div
                            key={act.id}
                            className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5"
                          >
                            <p className="font-medium text-[#171717]">{act.action}</p>
                            <p className="text-[11px] text-[#64748B]">
                              {act.target_name} ·{" "}
                              {new Date(act.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-[#E2E8F0] bg-white p-6 text-center text-xs text-[#64748B]">
                Select &ldquo;History&rdquo; on any employee to inspect their course progress, assignments, and learning activity.
              </Card>
            )}
          </div>
        </div>
        </div>
      )}

      {/* Tab 2: Invitations */}
      {activeTab === "invitations" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="border-[#E2E8F0] bg-white lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MailPlus className="size-4 text-[#6D28D9]" />
                <span>Invite Employee</span>
              </CardTitle>
              <CardDescription>
                Send a secure token-based invitation to join your organization.
              </CardDescription>
            </CardHeader>
            <form onSubmit={(e) => void handleSendInvitation(e)}>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="inv-email">Work Email</Label>
                  <Input
                    id="inv-email"
                    type="email"
                    value={invEmail}
                    onChange={(e) => setInvEmail(e.target.value)}
                    placeholder="employee@company.com"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="inv-name">Full Name</Label>
                  <Input
                    id="inv-name"
                    value={invName}
                    onChange={(e) => setInvName(e.target.value)}
                    placeholder="Jordan Lee"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="inv-role">Role</Label>
                    <Select
                      id="inv-role"
                      value={invRole}
                      onChange={(e) => setInvRole(e.target.value as OrgRole)}
                    >
                      <option value="employee">Employee</option>
                      <option value="manager">Team Manager</option>
                      {ctx.is_org_admin && (
                        <option value="org_admin">Organization Admin</option>
                      )}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="inv-job">Job Title</Label>
                    <Input
                      id="inv-job"
                      value={invJobTitle}
                      onChange={(e) => setInvJobTitle(e.target.value)}
                      placeholder="Software Engineer"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="inv-dept">Department</Label>
                    <Select
                      id="inv-dept"
                      value={invDept}
                      onChange={(e) => setInvDept(e.target.value)}
                    >
                      <option value="">None</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="inv-team">Team</Label>
                    <Select
                      id="inv-team"
                      value={invTeam}
                      onChange={(e) => setInvTeam(e.target.value)}
                    >
                      <option value="">None</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <Button type="submit" size="sm" disabled={sendingInvite} className="w-full">
                  {sendingInvite && <Loader2 className="animate-spin" />}
                  <span>Send Invitation</span>
                </Button>
              </CardContent>
            </form>
          </Card>

          <Card className="border-[#E2E8F0] bg-white lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-base">
                Sent Invitations ({invitations.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {invitations.length === 0 ? (
                <p className="text-xs text-[#64748B]">No invitations sent yet.</p>
              ) : (
                invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#171717]">{inv.email}</span>
                        <Badge variant="brand" className="uppercase">
                          {inv.role}
                        </Badge>
                        <Badge
                          variant={
                            inv.status === "accepted"
                              ? "success"
                              : inv.status === "pending"
                                ? "warning"
                                : "secondary"
                          }
                        >
                          {inv.status}
                        </Badge>
                      </div>
                      <p className="font-mono text-[11px] text-[#64748B]">
                        Token: {inv.token}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            `${window.location.origin}/business/invitations/accept?token=${inv.token}`
                          );
                          setFeedback("Invitation link copied to clipboard.");
                        }}
                      >
                        <Copy className="size-3.5" />
                        <span>Copy Link</span>
                      </Button>
                      {inv.status !== "accepted" && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            void resendInvitation(inv.id).then(() => {
                              setFeedback(`Invitation resent to ${inv.email}.`);
                              return loadAll();
                            });
                          }}
                        >
                          Resend
                        </Button>
                      )}
                      {inv.status === "pending" && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void revokeInvitation(inv.id).then(loadAll)}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}

              <div className="mt-4 border-t border-[#E2E8F0] pt-4">
                <p className="text-xs font-bold text-[#171717]">
                  CSV Bulk Import Invitations
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Paste CSV rows with header: email,full_name,role,job_title,team
                </p>
                <Textarea
                  rows={3}
                  className="mt-2 font-mono text-xs"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={"email,full_name,role,job_title,team\nalex@company.com,Alex Kim,employee,Engineer,Platform"}
                />
                <Button
                  type="button"
                  size="xs"
                  className="mt-2"
                  disabled={bulkImporting || !csvText.trim()}
                  onClick={() => {
                    setBulkImporting(true);
                    void bulkImportMembers(csvText)
                      .then((res) => {
                        setFeedback(
                          `Bulk import complete: ${res.created_count} invited, ${res.skipped_count} skipped.`
                        );
                        setCsvText("");
                        return loadAll();
                      })
                      .catch((err) => {
                        setErrorMsg(
                          err instanceof Error ? err.message : "Bulk import failed."
                        );
                      })
                      .finally(() => setBulkImporting(false));
                  }}
                >
                  {bulkImporting && <Loader2 className="animate-spin" />}
                  <span>Import CSV Invitations</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 3: Departments & Teams */}
      {activeTab === "departments" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 text-[#6D28D9]" />
                <span>Departments ({departments.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={(e) => void handleCreateDept(e)} className="flex gap-2">
                <Input
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Department name (e.g. Engineering)"
                  required
                />
                <Input
                  value={deptHead}
                  onChange={(e) => setDeptHead(e.target.value)}
                  placeholder="Head email (optional)"
                />
                <Button type="submit" size="sm">
                  <Plus className="size-4" />
                </Button>
              </form>

              <div className="space-y-2">
                {departments.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#171717]">{d.name}</p>
                      <p className="text-[#64748B]">
                        {d.team_count} teams · {d.member_count} members
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => setDeleteDeptTarget(d)}
                    >
                      <Trash2 className="size-3.5 text-red-600" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-[#6D28D9]" />
                <span>Teams & Groups ({teams.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={(e) => void handleCreateTeam(e)} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Team name (e.g. Platform)"
                    required
                  />
                  <Select value={teamDept} onChange={(e) => setTeamDept(e.target.value)}>
                    <option value="">No Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Input
                    value={teamLead}
                    onChange={(e) => setTeamLead(e.target.value)}
                    placeholder="Team lead email (optional)"
                  />
                  <Button type="submit" size="sm">
                    <Plus className="size-4" />
                    <span>Add Team</span>
                  </Button>
                </div>
              </form>

              {editingTeam && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void updateTeam(editingTeam.id, {
                      lead_email: editTeamLead.trim(),
                      seat_limit: editTeamSeatLimit ? Number(editTeamSeatLimit) : null,
                    })
                      .then(() => {
                        setFeedback(`Updated group "${editingTeam.name}".`);
                        setEditingTeam(null);
                        return loadAll();
                      })
                      .catch((err) =>
                        setErrorMsg(
                          err instanceof Error ? err.message : "Failed to update group."
                        )
                      );
                  }}
                  className="space-y-2 rounded-md border border-[#6D28D9] bg-[#F5F3FF]/40 p-3 text-xs"
                >
                  <p className="font-bold text-[#171717]">
                    Edit Group: {editingTeam.name}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={editTeamLead}
                      onChange={(e) => setEditTeamLead(e.target.value)}
                      placeholder="Group Admin email"
                    />
                    <Input
                      type="number"
                      min={1}
                      value={editTeamSeatLimit}
                      onChange={(e) => setEditTeamSeatLimit(e.target.value)}
                      placeholder="Licence pool (seats)"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" size="xs">
                      Save Group
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => setEditingTeam(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                  <div className="mt-2 flex gap-2 border-t border-[#DDD6FE] pt-2">
                    <Select
                      aria-label="Add employee to group"
                      value={groupAssignMemberId}
                      onChange={(e) => setGroupAssignMemberId(e.target.value)}
                    >
                      <option value="">Select employee to add...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name || m.email}
                        </option>
                      ))}
                    </Select>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={!groupAssignMemberId}
                      onClick={() => {
                        if (!groupAssignMemberId) return;
                        void updateOrganizationMember(groupAssignMemberId, {
                          team: editingTeam.id,
                        })
                          .then(() => {
                            setFeedback(`Added employee to group "${editingTeam.name}".`);
                            setGroupAssignMemberId("");
                            return loadAll();
                          })
                          .catch((err) =>
                            setErrorMsg(
                              err instanceof Error
                                ? err.message
                                : "Failed to add employee to group."
                            )
                          );
                      }}
                    >
                      Add to Group
                    </Button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#171717]">{t.name}</p>
                      <p className="text-[#64748B]">
                        {t.department_name || "General"} · {t.member_count} members
                        {t.seat_limit ? ` · Pool: ${t.seat_limit} seats` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setEditingTeam(t);
                          setEditTeamLead(t.lead_email || "");
                          setEditTeamSeatLimit(
                            t.seat_limit !== null && t.seat_limit !== undefined
                              ? String(t.seat_limit)
                              : ""
                          );
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => setDeleteTeamTarget(t)}
                      >
                        <Trash2 className="size-3.5 text-red-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 4: Organization Profile */}
      {activeTab === "organization" && ctx.is_org_admin && (
        <Card className="max-w-2xl border-[#E2E8F0] bg-white">
          <CardHeader>
            <CardTitle className="text-base">Organization Profile</CardTitle>
            <CardDescription>
              Update company name, logo URL, industry, and description.
            </CardDescription>
          </CardHeader>
          <form onSubmit={(e) => void handleSaveOrg(e)}>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input
                    id="org-name"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="org-logo">Logo URL</Label>
                  <Input
                    id="org-logo"
                    value={orgLogo}
                    onChange={(e) => setOrgLogo(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="org-industry">Industry</Label>
                  <Input
                    id="org-industry"
                    value={orgIndustry}
                    onChange={(e) => setOrgIndustry(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="org-size">Company Size</Label>
                  <Input
                    id="org-size"
                    value={orgSize}
                    onChange={(e) => setOrgSize(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="org-web">Website</Label>
                  <Input
                    id="org-web"
                    value={orgWebsite}
                    onChange={(e) => setOrgWebsite(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="org-desc">Company Description</Label>
                <Textarea
                  id="org-desc"
                  rows={3}
                  value={orgDesc}
                  onChange={(e) => setOrgDesc(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm" disabled={savingOrg}>
                {savingOrg && <Loader2 className="animate-spin" />}
                <span>Save Organization Profile</span>
              </Button>
            </CardContent>
          </form>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteDeptTarget)}
        title="Delete Department"
        description={`Delete department "${deleteDeptTarget?.name ?? ""}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteDeptTarget) {
            void deleteDepartment(deleteDeptTarget.id).then(() => {
              setDeleteDeptTarget(null);
              void loadAll();
            });
          }
        }}
        onClose={() => setDeleteDeptTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTeamTarget)}
        title="Delete Team"
        description={`Delete team "${deleteTeamTarget?.name ?? ""}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTeamTarget) {
            void deleteTeam(deleteTeamTarget.id).then(() => {
              setDeleteTeamTarget(null);
              void loadAll();
            });
          }
        }}
        onClose={() => setDeleteTeamTarget(null)}
      />
    </div>
  );
}
