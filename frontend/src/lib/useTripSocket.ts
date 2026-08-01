"use client";

import { useEffect, useRef } from "react";
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { useAuth } from "@/lib/auth";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "http://localhost:8080/ws";

export function useTripSocket(tripId: string | undefined, onRefresh: () => void) {
  const cb = useRef(onRefresh);
  const token = useAuth((s) => s.token);

  // Refs must not be written during render; keeping the latest callback in its own effect lets
  // the socket effect below depend only on tripId/token and never reconnect on a new callback.
  useEffect(() => {
    cb.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    // The broker now authenticates CONNECT and authorises each SUBSCRIBE against trip
    // membership, so the access token must be presented on the STOMP frame.
    if (!tripId || !token) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL) as WebSocket,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 3000,
      onConnect: () => {
        client.subscribe(`/topic/trips/${tripId}`, () => {
          cb.current();
        });
      },
    });

    client.activate();
    return () => {
      client.deactivate();
    };
  }, [tripId, token]);
}
