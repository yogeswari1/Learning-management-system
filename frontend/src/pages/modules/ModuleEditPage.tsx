import {
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ModuleForm } from "@/components/modules/ModuleForm";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/context/useAuth";
import {
  isResourceDemoMode,
  markResourceBackendMode,
  updateDemoModule,
} from "@/data/demoPlatformStore";
import { useModuleDetail } from "@/hooks/useModuleDetail";
import { ApiError } from "@/lib/api";
import {
  MODULES_ENDPOINT,
  updateModule,
  type ModuleMutationPayload,
} from "@/lib/modules-api";
import { cn } from "@/lib/utils";

export function ModuleEditPage() {
  const { moduleId = "" } = useParams<{ moduleId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { loadState, moduleRecord, isSampleData, errorMessage, reload } =
    useModuleDetail(moduleId);

  const handleUpdate = async (payload: ModuleMutationPayload) => {
    if (isSampleData || isResourceDemoMode("modules")) {
      const updated = updateDemoModule(moduleId, payload, user?.email);
      if (!updated) {
        throw new Error("Module record was not found in Demo Mode.");
      }
      navigate(`/modules-media/${encodeURIComponent(updated.id)}`, {
        replace: true,
        state: { demoNotice: `Saved changes to "${updated.title}" in Demo Mode.` },
      });
      return;
    }

    try {
      const updated = await updateModule(moduleId, payload);
      markResourceBackendMode("modules", "live");
      navigate(`/modules-media/${encodeURIComponent(updated.id)}`, {
        replace: true,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("modules", "demo");
        const updated = updateDemoModule(moduleId, payload, user?.email);
        if (updated) {
          navigate(`/modules-media/${encodeURIComponent(updated.id)}`, {
            replace: true,
            state: {
              demoNotice: `Saved changes to "${updated.title}" in Demo Mode.`,
            },
          });
          return;
        }
      }
      throw err;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-[#6D28D9] uppercase">
            HRX LMS · Modules &amp; Media
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Edit Module
          </h1>
          <p className="text-sm text-muted-foreground">
            Update module ordering, publishing status, and media metadata.
          </p>
        </div>

        <Link
          to={
            moduleId
              ? `/modules-media/${encodeURIComponent(moduleId)}`
              : "/modules-media"
          }
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit"
          )}
        >
          <ArrowLeft className="text-[#6D28D9]" />
          <span>Back to Module</span>
        </Link>
      </div>

      {loadState === "loading" && (
        <Card>
          <CardContent className="flex min-h-48 items-center justify-center py-12 text-sm text-muted-foreground">
            Loading module record...
          </CardContent>
        </Card>
      )}

      {loadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>Module Record Unavailable (404)</span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-warning-foreground/90">
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET / PATCH {MODULES_ENDPOINT}
              {moduleId}/
            </code>
          </CardContent>
        </Card>
      )}

      {loadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Unable to Load Module</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={() => void reload()}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "ready" && moduleRecord && (
        <ModuleForm
          mode="edit"
          initialValues={moduleRecord}
          cancelTo={`/modules-media/${encodeURIComponent(moduleRecord.id)}`}
          onSubmit={handleUpdate}
        />
      )}
    </div>
  );
}
