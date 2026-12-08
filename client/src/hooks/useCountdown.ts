import { useCallback, useEffect, useState } from "react";

export function useCountdown(initialSeconds = 0) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const start = useCallback((seconds = 60) => {
    setSecondsLeft(Math.max(0, Math.floor(seconds)));
  }, []);

  const reset = useCallback(() => {
    setSecondsLeft(0);
  }, []);

  return {
    secondsLeft,
    isRunning: secondsLeft > 0,
    start,
    reset
  };
}
