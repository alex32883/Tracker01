#!/usr/bin/env python3
"""
Helm rollback helper: stage-based chart inspection and manipulation.

Designed to run on Linux with ``helm`` on PATH against a configured Kubernetes
namespace. Install layout: ``<INSTALL_PATH>/bin/rollback.py`` and
``<INSTALL_PATH>/conf/rollback.conf``.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import subprocess
import sys
from pathlib import Path
from typing import Any


STAGES = (
    "help",
    "validate",
    "backup_verify",
    "job_delete",
    "stateless_uninstall",
    "infra_uninstall",
    "rollback_pre_deploy",
    "rollback_monitor_integration",
    "rollback_bro_integration",
    "rollback_cluster_scoped_resources",
)

# kubectl get jobs | grep … (substring match, case-insensitive).
# Order of names matches Task3: delete uses all-services, post-install, nrm.
JOB_DELETE_GREP_PATTERNS: tuple[str, ...] = (
    "eric-enm-models-all-services-job",
    "eric-enm-models-post-install-job",
    "eric-enm-models-nrm-job",
)


def install_root() -> Path:
    """INSTALL_PATH layout: <root>/bin/rollback.py, <root>/conf/rollback.conf"""
    return Path(__file__).resolve().parent.parent


def load_config(conf_path: Path) -> dict[str, str]:
    if not conf_path.is_file():
        sys.stderr.write(f"Configuration not found: {conf_path}\n")
        sys.exit(1)

    cfg: dict[str, str] = {}
    for raw in conf_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if "=" not in line:
            continue
        key, _, value = line.partition("=")
        cfg[key.strip()] = value.strip().strip('"').strip("'")
    return cfg


def run_helm(args: list[str], *, env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
    merged = {**os.environ, **(env or {})}
    return subprocess.run(
        ["helm", *args],
        capture_output=True,
        text=True,
        env=merged,
        check=False,
    )


def run_kubectl(args: list[str], *, env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
    merged = {**os.environ, **(env or {})}
    return subprocess.run(
        ["kubectl", *args],
        capture_output=True,
        text=True,
        env=merged,
        check=False,
    )


def helm_list_json(namespace: str) -> list[dict[str, Any]]:
    proc = run_helm(["list", "-n", namespace, "-a", "-o", "json"])
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr or proc.stdout or "helm list failed\n")
        sys.exit(proc.returncode)
    text = (proc.stdout or "").strip()
    if not text:
        return []
    return json.loads(text)


def helm_history_json(namespace: str, release: str) -> list[dict[str, Any]]:
    proc = run_helm(["history", "-n", namespace, release, "-o", "json"])
    if proc.returncode != 0:
        sys.stderr.write(
            f"helm history failed for {release!r}:\n{proc.stderr or proc.stdout or ''}\n"
        )
        return []
    text = (proc.stdout or "").strip()
    if not text:
        return []
    return json.loads(text)


def deployed_and_previous(history: list[dict[str, Any]]) -> tuple[int | None, int | None]:
    """Current deployed revision and the revision immediately before it (max rev < deployed)."""
    if not history:
        return None, None
    deployed_revs: list[int] = []
    all_revs: list[int] = []
    for row in history:
        try:
            rev = int(row["revision"])
        except (KeyError, TypeError, ValueError):
            continue
        all_revs.append(rev)
        status = str(row.get("status", "")).lower()
        if status == "deployed":
            deployed_revs.append(rev)
    if not deployed_revs:
        return None, None
    current = max(deployed_revs)
    older = [r for r in all_revs if r < current]
    previous = max(older) if older else None
    return current, previous


def release_stateless(names: list[str], namespace: str) -> str | None:
    suffix = f"-enm-stateless-integration-{namespace}"
    for n in names:
        if n.endswith(suffix):
            return n
    return None


def release_infra(names: list[str], namespace: str) -> str | None:
    suffix = f"-enm-infra-integration-{namespace}"
    for n in names:
        if n.endswith(suffix):
            return n
    return None


def release_pre_deploy(names: list[str], namespace: str) -> str | None:
    suffix = f"-enm-pre-deploy-integration-{namespace}"
    for n in names:
        if n.endswith(suffix):
            return n
    return None


def release_monitoring(names: list[str], namespace: str) -> str | None:
    suffix = f"-enm-monitoring-integration-{namespace}"
    for n in names:
        if n.endswith(suffix):
            return n
    return None


def release_bro(names: list[str], namespace: str) -> str | None:
    suffix = f"-enm-bro-integration-{namespace}"
    for n in names:
        if n.endswith(suffix):
            return n
    return None


def release_cluster_scoped(names: list[str], namespace: str) -> str | None:
    suffix = f"-enm-cluster-scoped-resources-{namespace}"
    for n in names:
        if n.endswith(suffix):
            return n
    return None


def stage_validate(namespace: str) -> None:
    # 1) helm list (human output)
    print("List of all helm charts")
    proc_list = run_helm(["list", "-n", namespace, "-a"])
    if proc_list.returncode != 0:
        sys.stderr.write(proc_list.stderr or proc_list.stdout or "helm list failed\n")
        sys.exit(proc_list.returncode)
    sys.stdout.write(proc_list.stdout or "")
    if proc_list.stderr:
        sys.stderr.write(proc_list.stderr)

    releases = helm_list_json(namespace)
    names = [str(r["name"]) for r in releases if r.get("name")]

    # 2) helm history per release
    for name in names:
        print()
        proc_hist = run_helm(["history", "-n", namespace, name])
        if proc_hist.returncode != 0:
            sys.stderr.write(
                f"helm history failed for {name!r}:\n{proc_hist.stderr or proc_hist.stdout or ''}\n"
            )
            continue
        sys.stdout.write(proc_hist.stdout or "")
        if proc_hist.stderr:
            sys.stderr.write(proc_hist.stderr)

    # 3) summary table
    print()
    rows: list[tuple[str, str, str]] = []
    for name in names:
        hist = helm_history_json(namespace, name)
        cur, prev = deployed_and_previous(hist)
        rows.append(
            (
                name,
                str(cur) if cur is not None else "",
                str(prev) if prev is not None else "",
            )
        )

    col0 = max((len("chart name"), *(len(r[0]) for r in rows))) if rows else len("chart name")
    col1 = max((len("Deployed_Revision"), *(len(r[1]) for r in rows))) if rows else len(
        "Deployed_Revision"
    )
    col2 = max((len("Previous_revision"), *(len(r[2]) for r in rows))) if rows else len(
        "Previous_revision"
    )

    header = f"{'chart name'.ljust(col0)}  {'Deployed_Revision'.ljust(col1)}  {'Previous_revision'.ljust(col2)}"
    print(header)
    for name, cur_s, prev_s in rows:
        print(f"{name.ljust(col0)}  {cur_s.ljust(col1)}  {prev_s.ljust(col2)}")


def _brocli_complete_scopes(output: str) -> set[str]:
    """Return scope values (ROLLBACK or ROLLBACK-bro) for data rows with Status COMPLETE."""
    found: set[str] = set()
    for line in output.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("Backup") or set(stripped) <= {"-", " "}:
            continue
        if "COMPLETE" not in stripped:
            continue
        parts = re.split(r"\s{2,}", stripped)
        if len(parts) < 3:
            continue
        scope = parts[1].strip()
        status = parts[2].strip()
        if status != "COMPLETE":
            continue
        if scope in ("ROLLBACK", "ROLLBACK-bro"):
            found.add(scope)
    return found


def stage_backup_verify(namespace: str) -> None:
    # Non-interactive exec (no -t) so this works without a TTY; same brocli invocations.
    base = ["exec", "-n", namespace, "deploy/brocli", "--", "brocli", "list"]
    captured: dict[str, str] = {}

    for scope_arg in ("ROLLBACK", "ROLLBACK-bro"):
        cmd_display = (
            f"kubectl exec -it deploy/brocli -n {namespace} -- brocli list --scope {scope_arg}"
        )
        print(cmd_display)
        proc = run_kubectl([*base, "--scope", scope_arg])
        if proc.returncode != 0:
            sys.stderr.write(proc.stderr or proc.stdout or "kubectl exec failed\n")
            sys.exit(proc.returncode)
        out = proc.stdout or ""
        captured[scope_arg] = out
        sys.stdout.write(out)
        if proc.stderr:
            sys.stderr.write(proc.stderr)
        print()

    scopes_rb = _brocli_complete_scopes(captured.get("ROLLBACK", ""))
    scopes_bro = _brocli_complete_scopes(captured.get("ROLLBACK-bro", ""))
    if "ROLLBACK" in scopes_rb and "ROLLBACK-bro" in scopes_bro:
        print("Rollback backup exists and valid")


def _helm_list_after_uninstall(namespace: str) -> None:
    proc = run_helm(["list", "-n", namespace, "-a"])
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr or proc.stdout or "helm list failed\n")
        sys.exit(proc.returncode)
    sys.stdout.write(proc.stdout or "")
    if proc.stderr:
        sys.stderr.write(proc.stderr)


def stage_stateless_uninstall(namespace: str, *, dry_run: bool) -> None:
    names = [str(r["name"]) for r in helm_list_json(namespace) if r.get("name")]
    release = release_stateless(names, namespace)
    if not release:
        sys.stderr.write(
            f"No stateless integration release found for namespace {namespace!r} "
            f"(expected name ending with '-enm-stateless-integration-{namespace}').\n"
        )
        sys.exit(1)

    cmd = ["helm", "uninstall", release, "-n", namespace]
    cmd_str = shlex.join(cmd)
    if dry_run:
        print("Command for stage stateless_uninstall:")
        print(cmd_str)
    else:
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        sys.stdout.write(proc.stdout or "")
        if proc.stderr:
            sys.stderr.write(proc.stderr)
        if proc.returncode != 0:
            sys.exit(proc.returncode)

    _helm_list_after_uninstall(namespace)


def _stage_helm_rollback(
    namespace: str,
    *,
    dry_run: bool,
    release: str | None,
    suffix_hint: str,
    stage_name: str,
) -> None:
    if not release:
        sys.stderr.write(
            f"No release found for {stage_name!r} "
            f"(expected name ending with {suffix_hint!r}).\n"
        )
        sys.exit(1)

    hist = helm_history_json(namespace, release)
    current, previous = deployed_and_previous(hist)
    if previous is None:
        sys.stderr.write(
            f"No previous revision to rollback to for {release!r} "
            f"(current deployed: {current}).\n"
        )
        sys.exit(1)

    cmd = ["helm", "rollback", release, str(previous), "-n", namespace]
    cmd_str = shlex.join(cmd)
    if dry_run:
        print(f"Command for stage {stage_name}:")
        print(cmd_str)
        return

    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    sys.stdout.write(proc.stdout or "")
    if proc.stderr:
        sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        sys.exit(proc.returncode)


def stage_rollback_pre_deploy(namespace: str, *, dry_run: bool) -> None:
    names = [str(r["name"]) for r in helm_list_json(namespace) if r.get("name")]
    release = release_pre_deploy(names, namespace)
    _stage_helm_rollback(
        namespace,
        dry_run=dry_run,
        release=release,
        suffix_hint=f"-enm-pre-deploy-integration-{namespace}",
        stage_name="rollback_pre_deploy",
    )


def stage_rollback_monitor_integration(namespace: str, *, dry_run: bool) -> None:
    names = [str(r["name"]) for r in helm_list_json(namespace) if r.get("name")]
    release = release_monitoring(names, namespace)
    _stage_helm_rollback(
        namespace,
        dry_run=dry_run,
        release=release,
        suffix_hint=f"-enm-monitoring-integration-{namespace}",
        stage_name="rollback_monitor_integration",
    )


def stage_rollback_bro_integration(namespace: str, *, dry_run: bool) -> None:
    names = [str(r["name"]) for r in helm_list_json(namespace) if r.get("name")]
    release = release_bro(names, namespace)
    _stage_helm_rollback(
        namespace,
        dry_run=dry_run,
        release=release,
        suffix_hint=f"-enm-bro-integration-{namespace}",
        stage_name="rollback_bro_integration",
    )


def stage_rollback_cluster_scoped_resources(namespace: str, *, dry_run: bool) -> None:
    names = [str(r["name"]) for r in helm_list_json(namespace) if r.get("name")]
    release = release_cluster_scoped(names, namespace)
    _stage_helm_rollback(
        namespace,
        dry_run=dry_run,
        release=release,
        suffix_hint=f"-enm-cluster-scoped-resources-{namespace}",
        stage_name="rollback_cluster_scoped_resources",
    )


def stage_help() -> None:
    """Print example invocations for every stage."""
    script = "python ./bin/rollback.py"
    for line in (
        f"{script} --stage=help",
        f"{script} --stage=validate",
        f"{script} --stage=backup_verify",
        f"{script} --stage=job_delete",
        f"{script} --stage=job_delete --dry-run",
        f"{script} --stage=stateless_uninstall",
        f"{script} --stage=stateless_uninstall --dry-run",
        f"{script} --stage=infra_uninstall",
        f"{script} --stage=infra_uninstall --dry-run",
        f"{script} --stage=rollback_pre_deploy",
        f"{script} --stage=rollback_pre_deploy --dry-run",
        f"{script} --stage=rollback_monitor_integration",
        f"{script} --stage=rollback_monitor_integration --dry-run",
        f"{script} --stage=rollback_bro_integration",
        f"{script} --stage=rollback_bro_integration --dry-run",
        f"{script} --stage=rollback_cluster_scoped_resources",
        f"{script} --stage=rollback_cluster_scoped_resources --dry-run",
    ):
        print(line)


def _job_delete_line_matches(line: str) -> bool:
    low = line.casefold()
    return any(p.casefold() in low for p in JOB_DELETE_GREP_PATTERNS)


def _kubectl_jobs_matching(namespace: str) -> tuple[str, list[str]]:
    """Return full `kubectl get jobs` text and job names that match the Task3 grep patterns."""
    proc = run_kubectl(["get", "jobs", "-n", namespace])
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr or proc.stdout or "kubectl get jobs failed\n")
        sys.exit(proc.returncode)
    text = proc.stdout or ""
    names: list[str] = []
    for raw in text.splitlines():
        line = raw.rstrip("\n")
        if not line.strip() or line.upper().startswith("NAME "):
            continue
        if not _job_delete_line_matches(line):
            continue
        first = line.split(None, 1)[0].strip()
        if first and not first.startswith("NAME"):
            names.append(first)
    return text, names


def stage_job_delete(namespace: str, *, dry_run: bool) -> None:
    grep_display = (
        "kubectl get jobs -n "
        + shlex.quote(namespace)
        + ' | grep -i '
        + shlex.quote(
            "eric-enm-models-all-services-job\\|eric-enm-models-nrm-job\\|eric-enm-models-post-install-job"
        )
    )
    print(grep_display)

    full_text, matched_names = _kubectl_jobs_matching(namespace)
    for line in full_text.splitlines():
        if _job_delete_line_matches(line):
            print(line)

    if not matched_names:
        print("(no matching jobs in namespace)")

    # Delete names seen in the namespace; if none matched, use Task3 job stems.
    delete_names = matched_names if matched_names else list(JOB_DELETE_GREP_PATTERNS)
    delete_cmd = ["kubectl", "delete", "job", *delete_names, "-n", namespace]
    delete_str = shlex.join(delete_cmd)

    if dry_run:
        print("Command for stage job_delete:")
        print(delete_str)
        return

    proc = subprocess.run(delete_cmd, capture_output=True, text=True, check=False)
    sys.stdout.write(proc.stdout or "")
    if proc.stderr:
        sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        sys.exit(proc.returncode)


def stage_infra_uninstall(namespace: str, *, dry_run: bool) -> None:
    names = [str(r["name"]) for r in helm_list_json(namespace) if r.get("name")]
    release = release_infra(names, namespace)
    if not release:
        sys.stderr.write(
            f"No infra integration release found for namespace {namespace!r} "
            f"(expected name ending with '-enm-infra-integration-{namespace}').\n"
        )
        sys.exit(1)

    cmd = ["helm", "uninstall", release, "-n", namespace]
    cmd_str = shlex.join(cmd)
    if dry_run:
        print("Command for stage infra_uninstall:")
        print(cmd_str)
    else:
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        sys.stdout.write(proc.stdout or "")
        if proc.stderr:
            sys.stderr.write(proc.stderr)
        if proc.returncode != 0:
            sys.exit(proc.returncode)

    _helm_list_after_uninstall(namespace)


def main() -> None:
    parser = argparse.ArgumentParser(description="Helm rollback tool (stage-based).")
    parser.add_argument(
        "--stage",
        required=True,
        help=f"Stage name: {', '.join(STAGES)}.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print commands instead of executing (stateless/infra uninstall, job_delete, "
        "rollback_* stages).",
    )
    args = parser.parse_args()

    stage = args.stage.strip().lower()
    if stage == "help":
        stage_help()
        return

    root = install_root()
    conf_file = root / "conf" / "rollback.conf"
    cfg = load_config(conf_file)

    namespace = cfg.get("NAMESPACE")
    if not namespace:
        sys.stderr.write("NAMESPACE is not set in rollback.conf\n")
        sys.exit(1)

    if stage == "validate":
        stage_validate(namespace)
    elif stage == "backup_verify":
        stage_backup_verify(namespace)
    elif stage == "job_delete":
        stage_job_delete(namespace, dry_run=args.dry_run)
    elif stage == "stateless_uninstall":
        stage_stateless_uninstall(namespace, dry_run=args.dry_run)
    elif stage == "infra_uninstall":
        stage_infra_uninstall(namespace, dry_run=args.dry_run)
    elif stage == "rollback_pre_deploy":
        stage_rollback_pre_deploy(namespace, dry_run=args.dry_run)
    elif stage == "rollback_monitor_integration":
        stage_rollback_monitor_integration(namespace, dry_run=args.dry_run)
    elif stage == "rollback_bro_integration":
        stage_rollback_bro_integration(namespace, dry_run=args.dry_run)
    elif stage == "rollback_cluster_scoped_resources":
        stage_rollback_cluster_scoped_resources(namespace, dry_run=args.dry_run)
    else:
        sys.stderr.write(f"Unknown stage: {args.stage!r}. Expected one of: {', '.join(STAGES)}\n")
        sys.exit(1)


if __name__ == "__main__":
    main()
