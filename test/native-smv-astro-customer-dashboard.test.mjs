import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("SMV ASTRO Customer Dashboard only exposes customer-authorized Live booking actions", () => {
  const source = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java");
  const start = source.indexOf("private void showCustomerDashboard()");
  const end = source.indexOf("private void showAstrologerDashboard()", start);
  assert.ok(start >= 0 && end > start, "Customer Dashboard method must exist");
  const customerDashboard = source.slice(start, end);
  assert.ok(customerDashboard.includes("/live/bookings/mine"));
  assert.ok(!customerDashboard.includes("/live/bookings/pending"), "Astrologer-only pending route must not appear in Customer Dashboard");
});

test("Customer Live bookings render native details and cancel only pending bookings", () => {
  const source = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java");
  assert.match(source, /renderCustomerLiveBookings\(data\)/);
  assert.match(source, /JSONArray bookings = data\.optJSONArray\("bookings"\)/);
  assert.match(source, /"pending"\.equalsIgnoreCase\(status\)/);
  assert.match(source, /cancelCustomerLiveBooking\(id\)/);
  assert.match(source, /POST/);
  assert.match(source, /\/live\/bookings\//);
  assert.match(source, /if \(!result\.optBoolean\("success"\)\)/);
  assert.match(source, /loadDashboardData\("Live Bookings \/ நேரடி முன்பதிவுகள்", "\/live\/bookings\/mine"\)/);
});
