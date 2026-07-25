"use client";

import { useEffect, useRef } from "react";
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "http://localhost:8080/ws";

export function useTripSocket(tripId: string | undefined, onRefresh: () => void) {
  const cb = useRef(onRefresh);
  cb.current = onRefresh;

  useEffect(() => {
    if (!tripId) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL) as WebSocket,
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
  }, [tripId]);
}
