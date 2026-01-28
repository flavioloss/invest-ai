
"use client";

import { useEffect } from "react";

export default function HomePage() {
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      window.location.href = "/chat";
    } else {
      window.location.href = "/login";
    }
  }, []);

  return null; // or a loading spinner
}
