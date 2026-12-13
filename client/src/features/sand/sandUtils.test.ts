import { describe, expect, it } from "vitest";
import {
  buildRiverSandInvoiceSummary,
  estimateRiverSandTransportCharges,
  getStateSandPolicy,
  isAndhraPradeshPinCode,
  isTelanganaPinCode,
  resolveIndianStateCode,
  validateRiverSandGeoFence
} from "../../types/sand";

describe("Sand & Pan-India State Policy Compliance Helpers", () => {
  it("resolves Indian states accurately from state names, PIN codes, and cities", () => {
    expect(resolveIndianStateCode({ postalCode: "533462" })).toBe("AP");
    expect(resolveIndianStateCode({ state: "Telangana" })).toBe("TS");
    expect(resolveIndianStateCode({ postalCode: "500032" })).toBe("TS");
    expect(resolveIndianStateCode({ city: "Hyderabad" })).toBe("TS");
    expect(resolveIndianStateCode({ postalCode: "600001" })).toBe("TN");
    expect(resolveIndianStateCode({ postalCode: "560001" })).toBe("KA");
    expect(resolveIndianStateCode({ postalCode: "400001" })).toBe("MH");
    expect(resolveIndianStateCode({ postalCode: "380001" })).toBe("GJ");
    expect(resolveIndianStateCode({ postalCode: "226001" })).toBe("UP");
    expect(resolveIndianStateCode({ postalCode: "800001" })).toBe("BR");
    expect(resolveIndianStateCode({ postalCode: "781001" })).toBe("AS");
  });

  it("returns distinct state sand policies for AP, Telangana (TGMDC), Maharashtra, and Northeast", () => {
    const ap = getStateSandPolicy({ state: "Andhra Pradesh", postalCode: "533462" });
    expect(ap.stateCode).toBe("AP");
    expect(ap.policyModel).toBe("FREE_SAND_LOGISTICS_ONLY");
    expect(ap.isRiverSandFree).toBe(true);
    expect(ap.canSellRiverSandDirectly).toBe(false);
    expect(ap.portalName).toContain("sand.ap.gov.in");

    const ts = getStateSandPolicy({ state: "Telangana", postalCode: "500032" });
    expect(ts.stateCode).toBe("TS");
    expect(ts.policyModel).toBe("STATE_MONOPOLY_PORTAL");
    expect(ts.isRiverSandFree).toBe(false);
    expect(ts.canSellRiverSandDirectly).toBe(false);
    expect(ts.requiresAis140GpsAndHsrp).toBe(true);
    expect(ts.portalName).toContain("SSMMS");
    expect(ts.riverTabTitle).toContain("TGMDC");
    expect(ts.stockyards.some((s) => s.name.includes("Sand Bazaar"))).toBe(true);

    const mh = getStateSandPolicy({ state: "Maharashtra", postalCode: "411001" });
    expect(mh.stateCode).toBe("MH");
    expect(mh.policyModel).toBe("PRIVATE_EAUCTION_LICENSED");
    expect(mh.canSellRiverSandDirectly).toBe(true);
    expect(mh.mSandHighlightBadge).toContain("Mandatory M-Sand");

    const as = getStateSandPolicy({ state: "Assam", postalCode: "781001" });
    expect(as.stateCode).toBe("AS");
    expect(as.policyModel).toBe("NORTHEAST_PERMIT_FOREST");
  });

  it("validates AP vs TS PIN codes and enforces intra-state geo-fencing in both states", () => {
    expect(isAndhraPradeshPinCode("533462")).toBe(true);
    expect(isTelanganaPinCode("500032")).toBe(true);
    expect(isAndhraPradeshPinCode("500032")).toBe(false);

    // AP stockyard -> AP PIN allowed, TS PIN blocked
    const validAp = validateRiverSandGeoFence({
      pickupStockyard: "Rajahmundry",
      pickupState: "AP",
      deliveryPin: "533462",
      deliveryState: "Andhra Pradesh"
    });
    expect(validAp.allowed).toBe(true);
    expect(validAp.pickupState).toBe("AP");

    const blockedTsFromAp = validateRiverSandGeoFence({
      pickupStockyard: "Rajahmundry",
      pickupState: "AP",
      deliveryPin: "500081",
      deliveryState: "Telangana"
    });
    expect(blockedTsFromAp.allowed).toBe(false);
    expect(blockedTsFromAp.reason).toContain("Inter-state river sand transport is prohibited");

    // TS stockyard -> TS PIN allowed, AP PIN blocked
    const validTs = validateRiverSandGeoFence({
      pickupStockyard: "Hyderabad Sand Bazaar",
      pickupState: "TS",
      deliveryPin: "500032",
      deliveryState: "Telangana"
    });
    expect(validTs.allowed).toBe(true);
    expect(validTs.pickupState).toBe("TS");

    const blockedApFromTs = validateRiverSandGeoFence({
      pickupStockyard: "Hyderabad Sand Bazaar",
      pickupState: "TS",
      deliveryPin: "533462",
      deliveryState: "Andhra Pradesh"
    });
    expect(blockedApFromTs.allowed).toBe(false);
    expect(blockedApFromTs.reason).toContain("Telangana");
  });

  it("builds compliant AP and Telangana invoices with Loading + Transport separated from Govt mineral charges", () => {
    const estimate = estimateRiverSandTransportCharges({
      baseLoadingChargeInr: 1200,
      perKmTransportRateInr: 65,
      distanceKm: 30
    });

    expect(estimate.sandCostInr).toBe(0);
    expect(estimate.totalServiceChargeInr).toBe(3150);

    const apInvoice = buildRiverSandInvoiceSummary({
      bookingNumber: "ETK-RS-123456",
      isAssistedBooking: false,
      govtOrderId: "APSAND-2026-999",
      pickupStockyard: "Rajahmundry",
      pickupState: "AP",
      sandType: "godavari_coarse_concrete",
      vehicleType: "tipper_10t",
      vehicleRcNumber: "AP05TX1234",
      minesRegistrationId: "APMINES-EG-111",
      loadingChargeInr: estimate.loadingChargeInr,
      transportCostInr: estimate.transportCostInr,
      distanceKm: estimate.distanceKm,
      perKmRateInr: estimate.perKmRateInr
    });
    expect(apInvoice.lineItems[0].label).toBe("Sand Cost (AP Govt Free Sand)");
    expect(JSON.stringify(apInvoice)).not.toContain("Sale of River Sand");

    const tsInvoice = buildRiverSandInvoiceSummary({
      bookingNumber: "ETK-RS-654321",
      isAssistedBooking: false,
      govtOrderId: "TGMDC-SSMMS-8899",
      pickupStockyard: "Hyderabad Sand Bazaar",
      pickupState: "TS",
      sandType: "tgmdc_sand_bazaar_graded",
      vehicleType: "tipper_10t",
      vehicleRcNumber: "TS09UD1234",
      minesRegistrationId: "TGMDC-VEH-991",
      loadingChargeInr: estimate.loadingChargeInr,
      transportCostInr: estimate.transportCostInr,
      distanceKm: estimate.distanceKm,
      perKmRateInr: estimate.perKmRateInr
    });
    expect(tsInvoice.lineItems[0].label).toContain("TGMDC / SSMMS Portal");
    expect(tsInvoice.complianceNotice).toContain("Telangana");
    expect(tsInvoice.sandCostInr).toBe(0);
  });
});
