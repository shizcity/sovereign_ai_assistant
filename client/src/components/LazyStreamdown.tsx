import { lazy, Suspense } from "react";

const Streamdown = lazy(() =>
  import("streamdown").then(({ Streamdown: StreamdownComponent }) => ({
    default: StreamdownComponent,
  })),
);

export function LazyStreamdown({ children }: { children: string }) {
  return (
    <Suspense fallback={<span className="whitespace-pre-wrap">{children}</span>}>
      <Streamdown>{children}</Streamdown>
    </Suspense>
  );
}
