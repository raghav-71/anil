"use client";

import React, { useState, useEffect } from "react";
import { formatDate } from "@/lib/utils";
import { Bell, RefreshCw, RotateCw, Mail, MessageCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [integrations, setIntegrations] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setNotifications(d.notifications || []);
        setIntegrations(d.integrations || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleRetryAll = async () => {
    setRetrying(true);
    try {
      await fetch("/api/notifications/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      await loadNotifications();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8D5C5] pb-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B597B]">
            Owner Delivery Queue
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#493129]">
            Gmail &amp; WhatsApp Notifications
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleRetryAll}
            disabled={retrying}
            className="px-4 py-2 rounded-full bg-[#493129] text-[#FFEDDB] text-xs font-bold inline-flex items-center gap-2"
          >
            <RotateCw className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`} />
            <span>Retry Pending / Failed</span>
          </button>
          <button
            type="button"
            onClick={loadNotifications}
            className="px-4 py-2 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] text-xs font-bold inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {integrations && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E8D5C5] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#8B597B]" />
              <div>
                <p className="font-bold text-[#493129]">Owner Gmail ({integrations.gmail?.ownerEmail})</p>
                <p className="text-[11px] text-[#806D63]">Mode: {integrations.gmail?.mode}</p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                integrations.gmail?.isConfigured
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {integrations.gmail?.isConfigured ? "Configured" : "Not Configured"}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E8D5C5] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MessageCircle className="w-4 h-4 text-[#8B597B]" />
              <div>
                <p className="font-bold text-[#493129]">
                  Owner WhatsApp (+{integrations.whatsapp?.ownerNumber})
                </p>
                <p className="text-[11px] text-[#806D63]">Meta Cloud API</p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                integrations.whatsapp?.isConfigured
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {integrations.whatsapp?.isConfigured ? "Configured" : "Not Configured"}
            </span>
          </div>
        </div>
      )}

      <div className="rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFDEC7]/60 text-[#493129] uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Details / Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D5C5] bg-white">
              {notifications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#806D63]">
                    <Bell className="w-6 h-6 mx-auto mb-1 text-[#8B597B]" />
                    No notification attempts recorded yet.
                  </td>
                </tr>
              ) : (
                notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="py-3 px-4 text-[#806D63]">{formatDate(n.created_at)}</td>
                    <td className="py-3 px-4 uppercase font-bold">{n.channel}</td>
                    <td className="py-3 px-4">{n.event_type}</td>
                    <td className="py-3 px-4 font-mono">{n.recipient}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          n.status === "sent"
                            ? "bg-emerald-100 text-emerald-800"
                            : n.status === "not_configured"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {n.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#806D63] max-w-xs truncate">
                      {n.last_error || n.subject}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
