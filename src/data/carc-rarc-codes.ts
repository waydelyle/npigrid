/**
 * Curated ASC X12 Claim Adjustment Reason Codes (CARC), Remittance Advice Remark Codes (RARC),
 * and Claim Adjustment Group Codes with Revenue Cycle Action Playbooks.
 * Source standards: X12 External Code Lists (x12.org).
 */

export type AdjustmentGroupCode = "CO" | "PR" | "OA" | "PI" | "CR";

export interface AdjustmentGroupInfo {
  code: AdjustmentGroupCode;
  name: string;
  description: string;
  defaultResponsibility: string;
}

export const ADJUSTMENT_GROUP_CODES: Record<AdjustmentGroupCode, AdjustmentGroupInfo> = {
  CO: {
    code: "CO",
    name: "Contractual Obligation",
    description:
      "Amount the provider is contractually obligated to write off under network participation agreements — cannot be billed to the patient.",
    defaultResponsibility: "Provider write-off (or appeal if denial/underpayment)",
  },
  PR: {
    code: "PR",
    name: "Patient Responsibility",
    description:
      "Amount assigned to the patient (deductible, coinsurance, copayment, or non-covered self-pay balance), subject to secondary insurance.",
    defaultResponsibility: "Bill secondary payer or patient",
  },
  OA: {
    code: "OA",
    name: "Other Adjustments",
    description:
      "Adjustments where neither contractual obligation nor patient responsibility directly applies (e.g., COB or split adjustments).",
    defaultResponsibility: "Review payer policy / COB rules",
  },
  PI: {
    code: "PI",
    name: "Payer Initiated Reductions",
    description:
      "Reductions initiated by the payer where no contract exists or the payer asserts the patient is not liable.",
    defaultResponsibility: "Review EOB/contract & appeal if erroneous",
  },
  CR: {
    code: "CR",
    name: "Corrections and Reversals",
    description:
      "Adjustments reflecting a prior claim correction, recoupment, or reversal.",
    defaultResponsibility: "Reconcile against original ICN & prior remittance",
  },
};

export type CodeCategory =
  | "Patient Cost-Share"
  | "Contractual / Fee Schedule"
  | "Coding & Modifiers"
  | "Missing / Invalid Info"
  | "Eligibility & Coverage"
  | "Medical Necessity"
  | "Prior Authorization"
  | "Timely Filing"
  | "Duplicate / Coordination"
  | "Bundling & NCCI"
  | "Provider / Enrollment"
  | "Remittance Remark";

export interface CarcRarcEntry {
  code: string;
  type: "CARC" | "RARC";
  shortTitle: string;
  officialDescription: string;
  category: CodeCategory;
  typicalGroups: readonly AdjustmentGroupCode[];
  actionType:
    | "Bill Patient / Secondary"
    | "Contractual Write-Off"
    | "Corrected Claim"
    | "Appeal with Documentation"
    | "Verify Eligibility / COB"
    | "Credentialing / Enrollment Fix"
    | "Informational / Paired Remark";
  billingPlaybook: string;
}

export const CARC_RARC_DATASET_VERSION = "X12-CARC-RARC-2026.1";

export const CARC_RARC_CODES: readonly CarcRarcEntry[] = [
  // Core CARCs
  {
    code: "1",
    type: "CARC",
    shortTitle: "Deductible Amount",
    officialDescription: "Deductible amount applied to the claim or service line.",
    category: "Patient Cost-Share",
    typicalGroups: ["PR"],
    actionType: "Bill Patient / Secondary",
    billingPlaybook:
      "Confirm secondary insurance (Medigap/Medicaid/commercial) first; if none or exhausted, transfer PR-1 balance to patient statement.",
  },
  {
    code: "2",
    type: "CARC",
    shortTitle: "Coinsurance Amount",
    officialDescription: "Coinsurance amount applied based on the member's benefit plan.",
    category: "Patient Cost-Share",
    typicalGroups: ["PR"],
    actionType: "Bill Patient / Secondary",
    billingPlaybook:
      "Submit to secondary payer with primary 835 COB loop if secondary coverage exists; otherwise bill patient for PR-2.",
  },
  {
    code: "3",
    type: "CARC",
    shortTitle: "Co-payment Amount",
    officialDescription: "Co-payment amount required by the patient's plan for the visit.",
    category: "Patient Cost-Share",
    typicalGroups: ["PR"],
    actionType: "Bill Patient / Secondary",
    billingPlaybook:
      "Reconcile against point-of-service copay collected at check-in; bill any uncollected copay remainder to patient.",
  },
  {
    code: "4",
    type: "CARC",
    shortTitle: "Procedure Code Inconsistent with Modifier",
    officialDescription:
      "The procedure code is inconsistent with the modifier used or a required modifier is missing.",
    category: "Coding & Modifiers",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Verify CPT/HCPCS-modifier compatibility (e.g., 25, 59, LT/RT, 26/TC, GP/GO/GN) against documentation and submit a corrected claim (frequency code 7).",
  },
  {
    code: "5",
    type: "CARC",
    shortTitle: "Procedure Code / Place of Service Mismatch",
    officialDescription: "The procedure code/type of bill is inconsistent with the place of service.",
    category: "Coding & Modifiers",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Check POS code (e.g., POS 11 office vs 22 outpatient hospital vs 02/10 telehealth) against CPT guidelines; correct and resubmit.",
  },
  {
    code: "11",
    type: "CARC",
    shortTitle: "Diagnosis Inconsistent with Procedure",
    officialDescription: "The diagnosis is inconsistent with the procedure.",
    category: "Medical Necessity",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Review ICD-10 diagnosis pointers (SV107) and payer LCD/NCD coverage articles. If documented clinical diagnosis supports the CPT, submit corrected claim.",
  },
  {
    code: "16",
    type: "CARC",
    shortTitle: "Claim/Service Lacks Information or Has Submission Error",
    officialDescription:
      "Claim/service lacks information or has submission/billing error(s). Always read paired RARC remark codes.",
    category: "Missing / Invalid Info",
    typicalGroups: ["CO", "OA"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Always inspect the accompanying RARC (e.g., M76, N20, N519, MA130) to pinpoint the exact missing field (CLIA #, NDC, referring NPI, taxonomy, or onset date), fix, and resubmit.",
  },
  {
    code: "18",
    type: "CARC",
    shortTitle: "Exact Duplicate Claim/Service",
    officialDescription: "Exact duplicate claim/service.",
    category: "Duplicate / Coordination",
    typicalGroups: ["CO", "OA"],
    actionType: "Contractual Write-Off",
    billingPlaybook:
      "Check original claim payment status. If already paid, write off duplicate. If two distinct services occurred same day, appeal or correct with modifier 76/77/59/XE and clinical notes.",
  },
  {
    code: "22",
    type: "CARC",
    shortTitle: "Coordination of Benefits — Another Payer May Cover",
    officialDescription: "This care may be covered by another payer per coordination of benefits.",
    category: "Duplicate / Coordination",
    typicalGroups: ["CO", "OA", "PR"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Verify primary vs. secondary coverage order (Medicare MSP, auto/workers' comp, commercial COB). Bill true primary payer or ask patient to update COB with insurer.",
  },
  {
    code: "23",
    type: "CARC",
    shortTitle: "Impact of Prior Payer(s) Adjudication",
    officialDescription:
      "The impact of prior payer(s) adjudication including payments and/or adjustments.",
    category: "Duplicate / Coordination",
    typicalGroups: ["OA", "CO"],
    actionType: "Contractual Write-Off",
    billingPlaybook:
      "Standard secondary remittance adjustment reflecting primary payer payment/contractual write-off. Reconcile primary + secondary allowed amounts before billing patient.",
  },
  {
    code: "26",
    type: "CARC",
    shortTitle: "Expenses Incurred Prior to Coverage",
    officialDescription: "Expenses incurred prior to coverage effective date.",
    category: "Eligibility & Coverage",
    typicalGroups: ["PR", "CO"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Confirm date of service and active plan effective date. Check for prior coverage or Medicaid retro-eligibility before billing patient.",
  },
  {
    code: "27",
    type: "CARC",
    shortTitle: "Expenses Incurred After Coverage Terminated",
    officialDescription: "Expenses incurred after coverage terminated.",
    category: "Eligibility & Coverage",
    typicalGroups: ["PR", "CO"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Run real-time 270/271 eligibility check for DOS, confirm whether patient switched plans (new member ID/payer), or verify self-pay responsibility.",
  },
  {
    code: "29",
    type: "CARC",
    shortTitle: "Time Limit for Filing Has Expired",
    officialDescription: "The time limit for filing has expired (timely filing denial).",
    category: "Timely Filing",
    typicalGroups: ["CO"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Never bill the patient for CO-29. Pull clearinghouse 277CA acceptance timestamp or prior EOB proving timely initial submission and submit a formal timely-filing appeal.",
  },
  {
    code: "31",
    type: "CARC",
    shortTitle: "Patient Cannot Be Identified as Our Insured",
    officialDescription: "Patient cannot be identified as our insured.",
    category: "Eligibility & Coverage",
    typicalGroups: ["PR", "CO"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Verify subscriber ID (including alpha prefix), patient DOB, legal name spelling, and relationship code against insurance card; resubmit corrected claim.",
  },
  {
    code: "45",
    type: "CARC",
    shortTitle: "Charge Exceeds Fee Schedule / Maximum Allowable",
    officialDescription:
      "Charge exceeds fee schedule/maximum allowable or contracted/legislated fee arrangement.",
    category: "Contractual / Fee Schedule",
    typicalGroups: ["CO"],
    actionType: "Contractual Write-Off",
    billingPlaybook:
      "Standard in-network contractual adjustment. Audit allowed amount against your contracted fee schedule or MPFS; write off if accurate, or appeal underpayment if allowed amount is below contract.",
  },
  {
    code: "49",
    type: "CARC",
    shortTitle: "Non-Covered Routine / Preventive Service",
    officialDescription:
      "This is a non-covered service because it is a routine/preventive exam or a diagnostic/screening procedure done in conjunction with a routine/preventive exam.",
    category: "Eligibility & Coverage",
    typicalGroups: ["CO", "PR"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Confirm whether a diagnostic/problem-focused ICD-10 applies or if modifier 25/33/PT is needed; verify plan preventive benefit rules before billing patient.",
  },
  {
    code: "50",
    type: "CARC",
    shortTitle: "Non-Covered — Not Deemed Medical Necessity",
    officialDescription:
      "These are non-covered services because this is not deemed a 'medical necessity' by the payer.",
    category: "Medical Necessity",
    typicalGroups: ["CO", "PR"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Check payer LCD/NCD/clinical policy. Verify ICD-10 specificity (avoid unspecified codes where documented) or appeal with progress notes, labs, and peer-reviewed guidelines. Only bill Medicare patients if valid ABN (GA modifier) was signed.",
  },
  {
    code: "55",
    type: "CARC",
    shortTitle: "Procedure/Treatment Deemed Experimental or Investigational",
    officialDescription:
      "Procedure/treatment/drug is deemed experimental/investigational by the payer.",
    category: "Medical Necessity",
    typicalGroups: ["CO", "PR"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Review payer medical policy and FDA clearance status. Appeal with clinical literature and medical records if standard of care; check ABN/waiver before patient billing.",
  },
  {
    code: "59",
    type: "CARC",
    shortTitle: "Processed Based on Multiple or Concurrent Procedure Rules",
    officialDescription:
      "Processed based on multiple or concurrent procedure rules (e.g., MPPR 50% surgical/imaging/therapy reduction).",
    category: "Contractual / Fee Schedule",
    typicalGroups: ["CO"],
    actionType: "Contractual Write-Off",
    billingPlaybook:
      "Verify CMS/payer multiple-procedure payment reduction math (e.g., 50% on secondary surgeries or therapy practice expense); write off contractual MPPR if properly calculated.",
  },
  {
    code: "96",
    type: "CARC",
    shortTitle: "Non-Covered Charge(s)",
    officialDescription:
      "Non-covered charge(s). At least one Remark Code must be provided to explain why.",
    category: "Eligibility & Coverage",
    typicalGroups: ["PR", "CO"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Read paired RARC code and member benefit exclusions. Confirm whether a covered alternative HCPCS/CPT code applies, or verify patient financial waiver/ABN before billing PR-96.",
  },
  {
    code: "97",
    type: "CARC",
    shortTitle: "Benefit Included in Payment for Another Service (Bundled)",
    officialDescription:
      "The benefit for this service is included in the payment/allowance for another service/procedure that has already been adjudicated.",
    category: "Bundling & NCCI",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Check NCCI PTP edits and global surgical package periods. If the service was truly distinct (separate encounter, anatomic site, or significant E/M), append appropriate modifier (25, 59, XE/XS/XP/XU, 24/79) and submit corrected claim/appeal.",
  },
  {
    code: "109",
    type: "CARC",
    shortTitle: "Claim/Service Not Covered by This Payer/Contractor",
    officialDescription:
      "Claim/service not covered by this payer/contractor. You must send the claim/service to the correct payer/contractor.",
    category: "Eligibility & Coverage",
    typicalGroups: ["CO", "OA"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Common when billing Traditional Medicare Part B for a Medicare Advantage (Part C) enrollee, or wrong BCBS/MAC jurisdiction. Verify active payer ID and resubmit to correct payer.",
  },
  {
    code: "119",
    type: "CARC",
    shortTitle: "Benefit Maximum for This Time Period Reached",
    officialDescription:
      "Benefit maximum for this time period or occurrence has been reached.",
    category: "Eligibility & Coverage",
    typicalGroups: ["PR", "CO"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Verify visit cap (e.g., PT/OT/chiropractic/behavioral health annual limits). For Medicare therapy threshold, confirm KX modifier for medical necessity; otherwise verify patient liability.",
  },
  {
    code: "146",
    type: "CARC",
    shortTitle: "Diagnosis Invalid for Date(s) of Service",
    officialDescription: "Diagnosis was invalid for the date(s) of service reported.",
    category: "Coding & Modifiers",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Check annual October 1 ICD-10-CM code additions/deletions and truncated codes requiring 5th–7th characters (e.g., laterality or episode of care); correct and resubmit.",
  },
  {
    code: "151",
    type: "CARC",
    shortTitle: "Information Does Not Support This Many/Frequency of Services",
    officialDescription:
      "Payment adjusted because the payer deems the information submitted does not support this many/frequency of services.",
    category: "Medical Necessity",
    typicalGroups: ["CO"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Review MUE (Medically Unlikely Edits) and unit calculations (e.g., drug J-code dosage units vs vials, or timed therapy 8-minute rule). Correct units or appeal with chart notes.",
  },
  {
    code: "167",
    type: "CARC",
    shortTitle: "Diagnosis(es) Is (Are) Not Covered",
    officialDescription: "This (these) diagnosis(es) is (are) not covered.",
    category: "Medical Necessity",
    typicalGroups: ["CO", "PR"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Confirm whether a secondary documented ICD-10 code meets payer medical-necessity criteria or whether an inappropriate screening/routine diagnosis was listed primary.",
  },
  {
    code: "170",
    type: "CARC",
    shortTitle: "Payment Denied When Performed/Billed by This Type of Provider",
    officialDescription:
      "Payment is denied when performed/billed by this type of provider.",
    category: "Provider / Enrollment",
    typicalGroups: ["CO"],
    actionType: "Credentialing / Enrollment Fix",
    billingPlaybook:
      "Verify rendering & billing NPI taxonomy codes in NPPES and payer enrollment file (PECOS/CAQH). Confirm provider specialty scope covers the billed CPT code.",
  },
  {
    code: "185",
    type: "CARC",
    shortTitle: "Rendering Provider Not Eligible to Perform Service",
    officialDescription:
      "The rendering provider is not eligible to perform the service billed.",
    category: "Provider / Enrollment",
    typicalGroups: ["CO"],
    actionType: "Credentialing / Enrollment Fix",
    billingPlaybook:
      "Verify rendering NPI credentialing status, state license, taxonomy code on file with the payer, and CLIA/supervision requirements.",
  },
  {
    code: "197",
    type: "CARC",
    shortTitle: "Precertification / Authorization / Notification Absent",
    officialDescription: "Precertification/authorization/notification/pre-treatment absent.",
    category: "Prior Authorization",
    typicalGroups: ["CO", "PI"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Check if a valid prior auth number was omitted from Loop 2300 REF*G1 (submit corrected claim). If not obtained, check payer retro-auth window (typically 24–72 hours or emergency exception).",
  },
  {
    code: "204",
    type: "CARC",
    shortTitle: "Service/Equipment/Drug Not Covered Under Current Benefit Plan",
    officialDescription:
      "This service/equipment/drug is not covered under the patient's current benefit plan.",
    category: "Eligibility & Coverage",
    typicalGroups: ["PR", "CO"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Verify plan benefit exclusion vs. medical/pharmacy benefit carve-out (e.g., buy-and-bill vs. PBM specialty pharmacy). Verify patient liability rules before billing.",
  },
  {
    code: "222",
    type: "CARC",
    shortTitle: "Exceeds Contracted Maximum Number of Hours/Days/Units",
    officialDescription:
      "Exceeds the contracted maximum number of hours/days/units by this provider for this period.",
    category: "Bundling & NCCI",
    typicalGroups: ["CO"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Verify MUE/unit cap for the CPT/HCPCS code. If units were billed correctly and clinically justified, appeal with operative/treatment documentation.",
  },
  {
    code: "234",
    type: "CARC",
    shortTitle: "Procedure Not Paid Separately",
    officialDescription: "This procedure is not paid separately.",
    category: "Bundling & NCCI",
    typicalGroups: ["CO"],
    actionType: "Contractual Write-Off",
    billingPlaybook:
      "Common for CMS status B (bundled) codes such as 99070 supplies or venipuncture bundled into primary procedure. Verify payer fee schedule status before writing off.",
  },
  {
    code: "242",
    type: "CARC",
    shortTitle: "Services Not Provided by Network/Primary Care Providers",
    officialDescription: "Services not provided by network/primary care providers.",
    category: "Provider / Enrollment",
    typicalGroups: ["PR", "CO"],
    actionType: "Credentialing / Enrollment Fix",
    billingPlaybook:
      "Check HMO referral requirement (Loop 2300 REF*9F) or verify rendering/billing NPI in-network effective date and TIN linkage with payer.",
  },
  {
    code: "252",
    type: "CARC",
    shortTitle: "Attachment/Other Documentation Required to Adjudicate",
    officialDescription:
      "An attachment/other documentation is required to adjudicate this claim/service.",
    category: "Missing / Invalid Info",
    typicalGroups: ["CO", "OA"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Read paired RARC to see required attachment (operative note, unlisted code description, invoice, or medical records) and submit via PWK/275 or payer portal.",
  },
  {
    code: "253",
    type: "CARC",
    shortTitle: "Sequestration — Reduction in Federal Payment",
    officialDescription: "Sequestration — reduction in federal payment (2% Medicare statutory cut).",
    category: "Contractual / Fee Schedule",
    typicalGroups: ["CO"],
    actionType: "Contractual Write-Off",
    billingPlaybook:
      "Mandatory 2% federal Medicare sequestration reduction on Medicare's payment portion (not the patient's 20% coinsurance). Always write off CO-253; never bill patient.",
  },
  {
    code: "256",
    type: "CARC",
    shortTitle: "Service Not Payable Per Managed Care Contract",
    officialDescription: "Service not payable per managed care contract.",
    category: "Contractual / Fee Schedule",
    typicalGroups: ["CO"],
    actionType: "Contractual Write-Off",
    billingPlaybook:
      "Audit against capitation or managed care fee schedule carve-outs; appeal if service is fee-for-service carved out.",
  },
  {
    code: "B7",
    type: "CARC",
    shortTitle: "Provider Not Certified/Eligible for This Procedure on DOS",
    officialDescription:
      "This provider was not certified/eligible to be paid for this procedure/service on this date of service.",
    category: "Provider / Enrollment",
    typicalGroups: ["CO"],
    actionType: "Credentialing / Enrollment Fix",
    billingPlaybook:
      "Verify CLIA certificate effective dates, PECOS/Medicare enrollment effective date, or taxonomy/specialty credentialing with the payer.",
  },
  {
    code: "B15",
    type: "CARC",
    shortTitle: "Requires Qualifying Procedure/Service to Be Paid",
    officialDescription:
      "This service/procedure requires that a qualifying service/procedure be received and covered.",
    category: "Bundling & NCCI",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Common with add-on CPT codes (+codes) billed without their primary parent procedure on the same claim. Verify primary CPT was billed and adjudicated.",
  },

  // High-Frequency RARCs (Remittance Advice Remark Codes)
  {
    code: "M15",
    type: "RARC",
    shortTitle: "Separately Billed Services/Tests Have Been Bundled",
    officialDescription:
      "Separately billed services/tests have been bundled as they are considered components of the same procedure.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Informational / Paired Remark",
    billingPlaybook:
      "Usually paired with CO-97. Check NCCI edits; only append modifier 59/X{EPSU} if documentation clearly supports distinct procedures.",
  },
  {
    code: "M20",
    type: "RARC",
    shortTitle: "Missing/Incomplete/Invalid HCPCS",
    officialDescription: "Missing/incomplete/invalid HCPCS procedure code.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Verify CPT/HCPCS code validity for date of service (check January 1 CPT updates) and resubmit corrected claim.",
  },
  {
    code: "M76",
    type: "RARC",
    shortTitle: "Missing/Incomplete/Invalid Diagnosis or Condition",
    officialDescription: "Missing/incomplete/invalid diagnosis or condition.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Check Loop 2300 HI segment for truncated or deleted ICD-10-CM code or missing pointer in SV107; correct and resubmit.",
  },
  {
    code: "M80",
    type: "RARC",
    shortTitle: "Not Covered When Performed During Same Session/Date as Previously Processed Service",
    officialDescription:
      "Not covered when performed during the same session/date as a previously processed service for the patient.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Informational / Paired Remark",
    billingPlaybook:
      "Verify whether same-day service was distinct and meets modifier 25/59/XE criteria; otherwise write off as bundled.",
  },
  {
    code: "MA01",
    type: "RARC",
    shortTitle: "Alert: Appeal Rights Notice (Medicare Redetermination)",
    officialDescription:
      "Alert: If you do not agree with what we approved for these services, you may appeal our decision (120 days for Medicare redetermination).",
    category: "Remittance Remark",
    typicalGroups: ["CO", "PR"],
    actionType: "Informational / Paired Remark",
    billingPlaybook:
      "Standard Medicare appeal-rights alert; track 120-day Level 1 Redetermination deadline from remittance date if appealing.",
  },
  {
    code: "MA04",
    type: "RARC",
    shortTitle: "Secondary Payment Cannot Be Considered Without Primary EOB",
    officialDescription:
      "Secondary payment cannot be considered without the identity of or payment information from the primary payer.",
    category: "Remittance Remark",
    typicalGroups: ["OA", "CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Include complete Loop 2320/2430 COB SVD/CAS segments from the primary 835 ERA (or attach primary EOB) and resubmit to secondary payer.",
  },
  {
    code: "MA18",
    type: "RARC",
    shortTitle: "Alert: Claim Forwarded to Secondary Insurer (Crossover)",
    officialDescription:
      "Alert: The claim information is also being forwarded to the patient's supplemental insurer.",
    category: "Remittance Remark",
    typicalGroups: ["PR"],
    actionType: "Informational / Paired Remark",
    billingPlaybook:
      "Hold patient billing for 21–30 days to allow automatic Medicare COBA crossover to secondary Medigap/Medicaid payer.",
  },
  {
    code: "MA130",
    type: "RARC",
    shortTitle: "Claim Contains Incomplete/Invalid Information — No Appeal Rights",
    officialDescription:
      "Your claim contains incomplete and/or invalid information, and no appeal rights are afforded because the claim is unprocessable.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Do NOT file a formal appeal for an unprocessable rejection. Fix the missing field indicated by paired CARC/RARC and submit as a brand-new clean claim.",
  },
  {
    code: "N19",
    type: "RARC",
    shortTitle: "Procedure Code Incidental to Primary Procedure",
    officialDescription: "Procedure code incidental to primary procedure.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Informational / Paired Remark",
    billingPlaybook:
      "Review NCCI Column 1 / Column 2 edit indicator (0 = never unbundle; 1 = unbundle only if distinct clinical service with modifier).",
  },
  {
    code: "N20",
    type: "RARC",
    shortTitle: "Service Not Payable With Other Service Rendered on Same Date",
    officialDescription: "Service not payable with other service rendered on the same date.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Check mutually exclusive CPT edits and E/M modifier 25 documentation requirements.",
  },
  {
    code: "N30",
    type: "RARC",
    shortTitle: "Patient Ineligible for This Service",
    officialDescription: "Patient ineligible for this service.",
    category: "Remittance Remark",
    typicalGroups: ["PR", "CO"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Verify age/gender/plan benefit rules for the procedure or confirm plan eligibility on date of service.",
  },
  {
    code: "N56",
    type: "RARC",
    shortTitle: "Procedure Code Billed Is Not Correct/Valid for Services Billed",
    officialDescription:
      "Procedure code billed is not correct/valid for the services billed or the date of service billed.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Confirm active CPT/HCPCS code effective dates and submit corrected claim with valid code.",
  },
  {
    code: "N115",
    type: "RARC",
    shortTitle: "Decision Based on Local Coverage Determination (LCD)",
    officialDescription: "This decision was based on a Local Coverage Determination (LCD).",
    category: "Remittance Remark",
    typicalGroups: ["CO", "PR"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Pull the MAC's active LCD & Billing/Coding Article for the CPT code; check covered ICD-10 list and required clinical criteria.",
  },
  {
    code: "N130",
    type: "RARC",
    shortTitle: "Consult Plan Benefit Documents for Covered Services",
    officialDescription:
      "Consult plan benefit documents/guidelines for information about restrictions for this service.",
    category: "Remittance Remark",
    typicalGroups: ["PR", "CO"],
    actionType: "Verify Eligibility / COB",
    billingPlaybook:
      "Verify patient's specific benefit plan summary (SPD) for exclusions or frequency caps.",
  },
  {
    code: "N362",
    type: "RARC",
    shortTitle: "Number of Days or Units Exceeds Acceptable Maximum",
    officialDescription:
      "The number of Days or Units of Service exceeds our acceptable maximum.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Paired with CARC 151/222 — audit MUE table and billed unit conversion; correct typo or appeal with supporting chart notes.",
  },
  {
    code: "N386",
    type: "RARC",
    shortTitle: "Decision Based on National Coverage Determination (NCD)",
    officialDescription:
      "This decision was based on a National Coverage Determination (NCD).",
    category: "Remittance Remark",
    typicalGroups: ["CO", "PR"],
    actionType: "Appeal with Documentation",
    billingPlaybook:
      "Review CMS National Coverage Determination manual for covered indications and diagnostic prerequisites.",
  },
  {
    code: "N479",
    type: "RARC",
    shortTitle: "Missing Explanation of Benefits (COB) / Primary Remittance",
    officialDescription: "Missing Explanation of Benefits (Coordination of Benefits or Medicare Secondary Payer).",
    category: "Remittance Remark",
    typicalGroups: ["CO", "OA"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Attach primary payer EOB or ensure electronic 837 Loop 2320/2430 COB segments match the primary 835 exactly.",
  },
  {
    code: "N519",
    type: "RARC",
    shortTitle: "Invalid Combination of HCPCS Modifiers",
    officialDescription: "Invalid combination of HCPCS modifiers.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Audit modifier ordering and mutually exclusive combinations (e.g., billing both 59 and XE, or LT+RT instead of 50 where required).",
  },
  {
    code: "N657",
    type: "RARC",
    shortTitle: "Claim Processed Under Corrected/Adjusted Remittance",
    officialDescription:
      "This should be billed with the appropriate code for these services.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Check payer coding bulletin for replacement HCPCS/CPT code (e.g., G-code or updated CPT) and submit corrected claim.",
  },
  {
    code: "N704",
    type: "RARC",
    shortTitle: "Alert: You May Not Appeal This Decision — Resubmit Corrected Claim",
    officialDescription:
      "Alert: You may not appeal this decision but can resubmit a corrected claim.",
    category: "Remittance Remark",
    typicalGroups: ["CO"],
    actionType: "Corrected Claim",
    billingPlaybook:
      "Submit a clean corrected claim rather than entering the formal appeals queue.",
  },
] as const;

const CARC_MAP = new Map<string, CarcRarcEntry>(
  CARC_RARC_CODES.filter((c) => c.type === "CARC").map((c) => [c.code.toUpperCase(), c])
);

const RARC_MAP = new Map<string, CarcRarcEntry>(
  CARC_RARC_CODES.filter((c) => c.type === "RARC").map((c) => [c.code.toUpperCase(), c])
);

export function lookupCarc(code: string): CarcRarcEntry | undefined {
  return CARC_MAP.get(code.trim().toUpperCase());
}

export function lookupRarc(code: string): CarcRarcEntry | undefined {
  return RARC_MAP.get(code.trim().toUpperCase());
}
