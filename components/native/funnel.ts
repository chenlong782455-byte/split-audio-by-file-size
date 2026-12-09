"use client";

import { installShipsiteFunnel, track } from "@/lib/analytics";

if (typeof window !== "undefined") installShipsiteFunnel(track);
