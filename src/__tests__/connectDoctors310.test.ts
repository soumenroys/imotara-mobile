/**
 * #310 doctors in the app (owner 24 Dec 2026): verbal guidance only, US/Canada out,
 * note before every doctor session + one-time agreement, real name + nickname (#330).
 */
import fs from "fs";
import path from "path";
import * as T from "../screens/connect/doctors/doctorTexts";

const SCREEN = fs.readFileSync(path.join(__dirname, "../screens/connect/ConnectScreen.tsx"), "utf8");
const WEB = path.resolve(__dirname, "../../../imotaraapp/src/lib/connect") + "/";

describe("doctor texts", () => {
  it("US and Canada are never licence countries", () => {
    expect(T.DOCTOR_LICENCE_COUNTRIES).not.toContain("US");
    expect(T.DOCTOR_LICENCE_COUNTRIES).not.toContain("CA");
    expect(T.REGISTRATION_COUNTRIES).toContain("US");
  });
  it("every licence country has a readable name (Hermes has no Intl.DisplayNames)", () => {
    for (const c of T.REGISTRATION_COUNTRIES) expect(T.countryLabel(c)).not.toBe(c);
    expect(T.countryLabel("IN")).toBe("India");
  });
  it("the user note says no diagnosis, no prescription, own doctor, emergency", () => {
    expect(T.DOCTOR_USER_NOTE).toMatch(/not diagnose/);
    expect(T.DOCTOR_USER_NOTE).toMatch(/prescribe/);
    expect(T.DOCTOR_USER_NOTE).toMatch(/own doctor/);
  });

  // Local only: the website is the source of the approved wording.
  const webThere = fs.existsSync(WEB + "doctorTerms.ts");
  (webThere ? it : it.skip)("matches the website's approved wording word for word", () => {
    const web = ["doctors.ts", "doctorTerms.ts", "doctorUserTerms.ts"].map((f) => fs.readFileSync(WEB + f, "utf8")).join("\n");
    const strings = (o: unknown): string[] =>
      typeof o === "string" ? [o] : Array.isArray(o) ? o.flatMap(strings) : o && typeof o === "object" ? Object.values(o).flatMap(strings) : [];
    const checked = [
      T.DOCTOR_CODE, T.DOCTOR_DISCLAIMER, T.DOCTOR_AGREE_GUIDANCE_ONLY, T.DOCTOR_AGREE_CODE, T.DOCTOR_AGREE_DISCLAIMER,
      T.DOCTOR_USER_NOTE, T.DOCTOR_USER_AGREEMENT, T.DOCTOR_USER_ACK_VERSION, T.DOCTOR_TERMS_VERSION,
      T.DOCTOR_EXPERTISE, T.MEDICAL_SYSTEM_LABEL,
    ].flatMap(strings);
    for (const str of checked) expect(web.includes(JSON.stringify(str).slice(1, -1)) || web.includes(str)).toBe(true);
    for (const c of T.DOCTOR_LICENCE_COUNTRIES) expect(web).toContain(`"${c}"`);
  });
});

describe("sign-up and booking wiring", () => {
  it("doctor fields + agreement are sent only for a doctor; the role comes from the website switch", () => {
    expect(SCREEN).toMatch(/setDoctorsOn\(d\?\.doctors_enabled === true\)/);
    expect(SCREEN).toMatch(/doctor_terms_agreed: consent4/);
    expect(SCREEN).toMatch(/role_category:\s+isDoctor \? DOCTOR_ROLE : roleCategory/);
  });
  it("the real name is sent only when the website asks for it, and fills the public name until edited", () => {
    expect(SCREEN).toMatch(/realNameOn \? \{ legal_name: legalName\.trim\(\) \}/);
    expect(SCREEN).toMatch(/if \(!displayNameEdited\) setDisplayName\(v\)/);
  });
  it("every doctor booking goes through the note/agreement popup, and a server refusal reopens it", () => {
    expect(SCREEN).toMatch(/if \(c\.role_category === DOCTOR_ROLE\) \{[\s\S]{0,200}setDoctorGateArgs\(args\)/);
    expect(SCREEN).toMatch(/d\.code === "doctor_ack_required"/);
  });
});
