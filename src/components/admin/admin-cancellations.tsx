"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/auth-context";
import type { AdminCancellationRequest } from "@/types/cancellation";

type RequestStatusFilter = "all" | "pending" | "approved" | "rejected";

export function AdminCancellations() {
  const { user, loading: authLoading } = useAuth();
  const [requests, setRequests] = useState<AdminCancellationRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<RequestStatusFilter>("pending");
  const [search, setSearch] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const requestSequence = useRef(0);

  const loadRequests = useCallback(async (cursor: string | null, append: boolean) => {
    const sequence = ++requestSequence.current;
    if (!user) {
      setRequests([]);
      setNextCursor(null);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      setError("");
      setNextCursor(null);
    }

    try {
      const token = await user.getIdToken();
      const query = new URLSearchParams({
        status: statusFilter,
        search: search.trim(),
        limit: "25",
      });
      if (cursor) query.set("cursor", cursor);
      const response = await fetch(`/api/admin/cancellations?${query.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as {
        requests?: AdminCancellationRequest[];
        nextCursor?: string | null;
        error?: string;
      };
      if (sequence !== requestSequence.current) return;
      if (!response.ok) throw new Error(result.error || "Unable to load cancellation requests.");
      const newRequests = Array.isArray(result.requests) ? result.requests : [];
      setRequests((current) => append ? [...current, ...newRequests] : newRequests);
      setNextCursor(typeof result.nextCursor === "string" ? result.nextCursor : null);
      setError("");
    } catch (caught) {
      if (sequence !== requestSequence.current) return;
      setError(caught instanceof Error ? caught.message : "Unable to load cancellation requests.");
      if (!append) setRequests([]);
    } finally {
      if (sequence === requestSequence.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [search, statusFilter, user]);

  useEffect(() => {
    if (authLoading) return;
    const timer = window.setTimeout(() => { void loadRequests(null, false); }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, loadRequests, search]);

  return (
    <section>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Admin Management</p>
          <h1 className="mt-2 text-3xl font-bold text-forest">Cancellation Requests</h1>
          <p className="mt-2 text-sm text-muted">Review customer requests and their order history.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_170px]">
          <label className="grid gap-1 text-xs font-semibold text-muted">
            Search order number or request ID
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              maxLength={100}
              className="h-10 rounded-lg border border-sage bg-white px-3 text-sm text-charcoal"
              placeholder="Search..."
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted">
            Request status
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as RequestStatusFilter)}
              className="h-10 rounded-lg border border-sage bg-white px-3 text-sm text-charcoal"
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All requests</option>
            </select>
          </label>
        </div>
      </header>

      {error ? <p className="mt-5 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading cancellation requests...</p> : null}
      {!loading && !error && requests.length === 0 ? (
        <div className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center">
          <h2 className="font-bold text-forest">No cancellation requests found</h2>
          <p className="mt-2 text-sm text-muted">Requests matching the selected status and search will appear here.</p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4">
        {requests.map((request) => (
          <article key={request.requestId} className="rounded-xl border border-sage-light bg-white p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-forest">Order #{request.orderNumber}</h2>
                  <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold capitalize text-forest">{request.status}</span>
                  <span className="text-xs text-muted">Order status: {request.orderStatus}</span>
                </div>
                <p className="mt-2 break-all text-xs text-muted">Request ID: {request.requestId}</p>
                <p className="mt-3 text-sm font-semibold text-charcoal">{request.customer.name || "Customer name unavailable"}</p>
                <p className="text-sm text-muted">{request.customer.email || "Email unavailable"}{request.customer.phone ? ` · ${request.customer.phone}` : ""}</p>
                <p className="mt-3 text-sm text-charcoal">{request.reason || "No reason recorded."}</p>
                <p className="mt-2 text-xs text-muted">
                  Requested {request.requestedAt ? new Date(request.requestedAt).toLocaleString("en-PK") : "date unavailable"}
                </p>
              </div>
              <Link
                href={`/admin/cancellations/${encodeURIComponent(request.requestId)}`}
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-forest px-4 text-sm font-bold text-white"
              >
                View details
              </Link>
            </div>
          </article>
        ))}
      </div>

      {nextCursor ? (
        <button
          type="button"
          onClick={() => void loadRequests(nextCursor, true)}
          disabled={loadingMore}
          className="mt-6 h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50"
        >
          {loadingMore ? "Loading..." : "Load more"}
        </button>
      ) : null}
    </section>
  );
}
