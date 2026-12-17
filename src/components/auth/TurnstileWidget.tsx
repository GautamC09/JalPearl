import { useEffect, useRef, useState } from "react";

type TurnstileOptions = {
  sitekey: string;
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
  theme?: "auto" | "light" | "dark";
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScript: Promise<void> | undefined;

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve();
  if (turnstileScript) return turnstileScript;

  turnstileScript = new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
    const script = existingScript ?? document.createElement("script");

    script.addEventListener(
      "load",
      () => {
        if (window.turnstile) resolve();
        else reject(new Error("Turnstile did not initialize."));
      },
      { once: true },
    );
    script.addEventListener("error", () => reject(new Error("Turnstile failed to load.")), {
      once: true,
    });

    if (!existingScript) {
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.turnstile = "true";
      document.head.appendChild(script);
    }
  }).catch((error: unknown) => {
    turnstileScript = undefined;
    throw error;
  });

  return turnstileScript;
}

export function TurnstileWidget({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken: (token: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    void loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return;

        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: "auto",
          callback: (token) => {
            setFailed(false);
            onToken(token);
          },
          "error-callback": () => {
            setFailed(true);
            onToken("");
          },
          "expired-callback": () => onToken(""),
        });
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        onToken("");
      });

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      onToken("");
    };
  }, [onToken, siteKey]);

  return (
    <div className="space-y-2" role="group" aria-label="Security check">
      <div ref={containerRef} />
      {failed && (
        <p role="alert" aria-live="assertive" className="text-sm text-destructive">
          The security check could not load. Refresh the page and try again.
        </p>
      )}
    </div>
  );
}
