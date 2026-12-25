// #331: the app shows bookings by the same rules as the server.
import { readFileSync } from "fs";
import { join } from "path";
import { startState, isConfirmedBooking, isBooking, startOpensAt } from "../screens/connect/scheduled";

const T = Date.parse("2026-12-26T12:30:00Z");
const row = { type: "scheduled", status: "pending", scheduled_at: new Date(T).toISOString(), scheduled_duration_min: 30, confirmed_at: "x" };

describe("#331 bookings in the app", () => {
  it("start window: 10 min early until the end of the booking", () => {
    expect(startState(row, T - 11 * 60_000)).toBe("too_early");
    expect(startState(row, T - 10 * 60_000)).toBe("open");
    expect(startState(row, T + 31 * 60_000)).toBe("missed");
    expect(startOpensAt(row.scheduled_at)).toBe(new Date(T - 10 * 60_000).toISOString());
  });

  it("request vs confirmed", () => {
    expect(isBooking({ ...row, confirmed_at: null })).toBe(true);
    expect(isConfirmedBooking({ ...row, confirmed_at: null })).toBe(false);
    expect(isConfirmedBooking(row)).toBe(true);
    expect(isConfirmedBooking({ ...row, type: "instant" })).toBe(false);
  });

  const src = readFileSync(join(__dirname, "../screens/connect/ConnectScreen.tsx"), "utf8");
  it("opening Connect never drops the user into a booking's chat", () => {
    expect(src).toMatch(/s\.status === "active" \|\| \(s\.status === "pending" && s\.type !== "scheduled"\)/);
  });
  it("companion confirms a booking (does not accept/start it) and starts it later", () => {
    expect(src).toMatch(/handleAction\(req\.id, req\.type === "scheduled" \? "confirm" : "accept"\)/);
    expect(src).toMatch(/handleAction\(b\.id, "start"\)/);
  });
});
