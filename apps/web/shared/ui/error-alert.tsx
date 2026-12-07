"use client";

import { TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "./alert";
import { Button } from "./button";

/**
 * The standard "this screen could not load" block, so every failed read looks
 * the same and always offers a way forward.
 */
export function ErrorStateAlert({
  title = "Could not load this",
  message,
  onRetry,
}: {
  title?: string;
  message?: string | null;
  onRetry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <TriangleAlert />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{message ?? "Something went wrong. Please try again."}</p>
        {onRetry ? (
          <Button type="button" variant="outline" size="sm" className="mt-1" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
