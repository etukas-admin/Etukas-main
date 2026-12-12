import { describe, expect, it } from "vitest";
import {
  buildRiverSandInvoiceSummary,
  estimateRiverSandTransportCharges,
  isAndhraPradeshPinCode,
  isTelanganaPinCode,
  validateRiverSandGeoFence
} from "../../types/sand";

describe("Sand & River Sand Compliance Helpers", () => {
  it("validates AP vs TS PIN codes and enforces AP intra-state geo-fencing", () => {
    expect(isAndhraPradeshPinCode("533462")).toBe(true);
    expect(isAndhraPradeshPinCode("515001")).toBe(true);
    expect(isTelanganaPinCode("500032")).toBe(true);
    expect(isAndhraPradeshPinCode("500032")).toBe(false);

    const validAp = validateRiverSandGeoFence({
      pickupStockyard: "Rajahmundry",
      deliveryPin: "533462",
      deliveryState: "Andhra Pradesh"
    });
    expect(validAp.allowed).toBe(true);
    expect(validAp.pickupState).toBe("AP");

    const blockedTs = validateRiverSandGeoFence({
      pickupStockyard: "Rajahmundry",
      deliveryPin: "500081",
      deliveryState: "Telangana"
    });
    expect(blockedTs.allowed).toBe(false);
    expect(blockedTs.reason).toContain("Inter-state river sand transport is prohibited");

    const blockedKarnataka = validateRiverSandGeoFence({
      pickupStockyard: "Kovvur",
      deliveryPin: "560001"
    });
    expect(blockedKarnataka.allowed).toBe(false);
  });

  it("calculates Loading + Transport upfront charges with Sand Cost strictly locked to ₹0 and builds compliant invoice", () => {
    const estimate = estimateRiverSandTransportCharges({
      baseLoadingChargeInr: 1200,
      perKmTransportRateInr: 65,
      distanceKm: 30
    });

    expect(estimate.sandCostInr).toBe(0);
    expect(estimate.loadingChargeInr).toBe(1200);
    expect(estimate.transportCostInr).toBe(1950);
    expect(estimate.totalServiceChargeInr).toBe(3150);

    const invoice = buildRiverSandInvoiceSummary({
      bookingNumber: "ETK-RS-123456",
      isAssistedBooking: false,
      govtOrderId: "APSAND-2026-999",
      pickupStockyard: "Rajahmundry",
      sandType: "godavari_coarse_concrete",
      vehicleType: "tipper_10t",
      vehicleRcNumber: "AP05TX1234",
      minesRegistrationId: "APMINES-EG-111",
      loadingChargeInr: estimate.loadingChargeInr,
      transportCostInr: estimate.transportCostInr,
      distanceKm: estimate.distanceKm,
      perKmRateInr: estimate.perKmRateInr
    });

    expect(invoice.sandCostInr).toBe(0);
    expect(invoice.totalPayableInr).toBe(3150);
    expect(invoice.lineItems[0].label).toBe("Sand Cost (AP Govt Free Sand)");
    expect(invoice.lineItems[0].amountInr).toBe(0);
    expect(invoice.lineItems[1].label).toBe("Loading & Transport Service Charges");
    expect(invoice.lineItems[1].amountInr).toBe(3150);
    expect(JSON.stringify(invoice)).not.toContain("Sale of River Sand");
  });
});
