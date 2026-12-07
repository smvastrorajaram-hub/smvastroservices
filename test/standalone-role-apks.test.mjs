import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../"+p, import.meta.url), "utf8");

test("standalone role APKs have unique package IDs and native launchers", () => {
  const apps = [
    ["smvcustomerproduction","in.smvastroservices.customer","customer"],
    ["smvastrologerproduction","in.smvastroservices.astrologer","astrologer"],
    ["smvadminproduction","in.smvastroservices.admin","admin"]
  ];
  for (const [module,pkg,role] of apps) {
    const gradle=read(module+"/build.gradle");
    const manifest=read(module+"/src/main/AndroidManifest.xml");
    const activity=read(module+"/src/main/java/"+pkg.replaceAll(".","/")+"/NativeRoleActivity.java");
    assert.ok(gradle.includes('applicationId "'+pkg+'"'));
    assert.ok(manifest.includes(".NativeRoleActivity"));
    assert.ok(activity.includes('"' + role + '"'));
    assert.ok(activity.includes("/api/auth/authorization"));
    assert.ok(!activity.includes("WebView"));
  }
});

test("registration entry points are role-specific and admin home is login-only", () => {
  const customer=read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java");
  const astrologer=read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java");
  const admin=read("smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java");
  assert.ok(customer.includes("showCustomerForm()"));
  assert.ok(!customer.includes('card("Astrologer Registration"'));
  assert.ok(astrologer.includes("showAstrologerForm()"));
  assert.ok(astrologer.includes("Choose Photo"));
  assert.ok(!astrologer.includes('card("Customer Registration"'));
  const home=admin.slice(admin.indexOf("private void showHome"),admin.indexOf("private void showCustomerForm"));
  assert.ok(!home.includes("Registration"));
  assert.ok(!home.includes("showCustomerForm"));
  assert.ok(!home.includes("showAstrologerForm"));
  assert.ok(admin.includes('boolean admin = result.optBoolean("isAdmin")'));
});

test("each standalone release workflow has dedicated signing secrets and module target", () => {
  for (const [role,module] of [["customer","CUSTOMER"],["astrologer","ASTROLOGER"],["admin","ADMIN"]]) {
    const workflow=read(".github/workflows/build-smv-"+role+"-production-apk.yml");
    const gradleModule="smv"+role+"production";
    assert.ok(workflow.includes("SMV_"+module+"_ANDROID_KEYSTORE_BASE64"));
    assert.ok(workflow.includes(":"+gradleModule+":assembleRelease"));
    assert.ok(workflow.includes("contents: write"));
  }
  const settings=read("settings.gradle");
  for (const module of ["smvcustomerproduction","smvastrologerproduction","smvadminproduction"]) assert.ok(settings.includes(module));
});
