import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const paths = {
  admin: "smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAdminDashboard.java",
  astrologer: "smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAstrologerDashboard.java",
  customer: "smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroCustomerDashboard.java",
  host: "smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java",
  kit: "smvlive/src/main/java/in/smvastroservices/live/Kit.java",
  json: "smvlive/src/main/java/in/smvastroservices/live/JsonView.java",
  api: "smvlive/src/main/java/in/smvastroservices/live/SmvApi.java",
  messages: "smvlive/src/main/java/in/smvastroservices/live/UserMessages.java",
  room: "smvlive/src/main/java/in/smvastroservices/live/LiveRoom.java"
};

test("PR #850 dashboard improvements are ported only into the SMV ASTRO package", () => {
  for (const [role, path] of Object.entries({
    admin: paths.admin, astrologer: paths.astrologer, customer: paths.customer
  })) {
    const source = read(path);
    assert.ok(source.startsWith("package in.smvastroservices.smvastro;"), role + " package");
    assert.ok(source.includes("JsonView."), role + " structured dashboard renderer");
  }
});

test("SMV ASTRO Admin application cards use structured rows and approval-aware controls", () => {
  const source = read(paths.admin);
  assert.ok(source.includes("AstroNativeProfileView.singleBiography(application)"));
  assert.ok(source.includes("JsonView.card(kit, visibleApplication)"));
  assert.ok(source.includes('kit.boxButton(box, "Approve"'));
  assert.ok(source.includes('kit.boxButton(box, "Reject"'));
  assert.ok(source.includes('if (!"approved".equals(status))'));
});

test("SMV ASTRO Astrologer dashboard refreshes scheduled bookings and stops polling on leave", () => {
  const source = read(paths.astrologer);
  assert.ok(source.includes("scheduleScheduledBookingPoll()"));
  assert.ok(source.includes("pollScheduledBookings()"));
  assert.ok(source.includes('api.get("/astrologer/appointments")'));
  assert.ok(source.includes("scheduledPollHandler.removeCallbacks(scheduledPoll)"));
  assert.ok(source.includes("live.booking.pending"));
});

test("SMV ASTRO Customer booking forms use native date and time pickers", () => {
  const source = read(paths.customer);
  assert.ok(source.includes("new DatePickerDialog"));
  assert.ok(source.includes("new TimePickerDialog"));
  assert.ok(source.includes('"DD/MM/YYYY"'));
  assert.ok(source.includes('kit.field(label, "HH:MM", false)'));
  assert.ok(source.includes('"%02d:%02d"'));
  assert.ok(!source.includes('"%02d:%02d:00"'));
  assert.ok(source.includes('Enter a valid 24-hour time in HH:MM format.'));
  assert.ok(source.includes("backendDate(f[1])"));
  assert.ok(source.includes("backendTime(f[2])"));
});

test("Native dashboard startup and task failures recover without exposing technical payloads", () => {
  const host = read(paths.host);
  const kit = read(paths.kit);
  const api = read(paths.api);
  const messages = read(paths.messages);
  assert.ok(host.includes("catch (RuntimeException | LinkageError error)"));
  assert.ok(host.includes("showDashboardRecovery(role)"));
  assert.ok(host.includes("Refresh Dashboard"));
  assert.ok(host.includes("UserMessages.fromException(error)"));
  assert.ok(host.includes("UserMessages.friendly(rawMessage, code"));
  assert.ok(kit.includes("UserMessages.fromException(error)"));
  assert.ok(kit.includes("RejectedExecutionException"));
  assert.ok(api.includes("UserMessages.friendly(rawMessage, code"));
  assert.ok(messages.includes("looksStructured(original)"));
});

test("Razorpay cancel/failure messages are safe and distinguish uncertain settlement", () => {
  const host = read(paths.host);
  const customer = read(paths.customer);
  const messages = read(paths.messages);
  assert.ok(host.includes("UserMessages.payment(description, code)"));
  assert.ok(host.includes("UserMessages.payment(error.getMessage(), 0)"));
  assert.ok(customer.includes("UserMessages.payment(message, 0)"));
  assert.ok(messages.includes("Payment was cancelled. You can try again whenever you are ready."));
  assert.ok(messages.includes("If money was deducted, check your wallet before trying again."));
});

test("SMV ASTRO Shared Native JSON renderer hides internal audit and identity fields", () => {
  const json = read(paths.json);
  assert.ok(json.includes("private static Object structured(Object value)"));
  assert.ok(json.includes('lower.equals("updatedby")'));
  assert.ok(json.includes('lower.equals("createdby")'));
  assert.ok(json.includes('lower.contains("firebase")'));
  assert.ok(json.includes('lower.contains("error")'));
  assert.ok(json.includes('lower.equals("metadata")'));
  assert.ok(json.includes("public static LinearLayout card"));
  assert.ok(json.includes("private static String summarize(JSONObject object)"));
});

test("SMV ASTRO Live Chat retains the expanded transcript and native review control", () => {
  const room = read(paths.room);
  assert.ok(room.includes("messagesView.setMinHeight(kit.dp(300))"));
  assert.ok(room.includes("input.setMinLines(3)"));
  assert.ok(room.includes("kit.starPicker("));
});


test("SMV ASTRO Native Live Chat shows the sender's own Astrologer or Customer name", () => {
  const room = read(paths.room);
  assert.match(room, /private String ownName\(\)/);
  assert.match(room, /session\.optString\(isCustomer \? "customerName" : "astrologerName", ""\)/);
  assert.match(room, /transcript\.append\(\(mine \? ownName\(\) : other\(\)\)/);
  assert.doesNotMatch(room, /transcript\.append\(mine \? ": "/);
});
