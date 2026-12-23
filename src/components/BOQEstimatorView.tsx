import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calculator,
  Download,
  Printer,
  X,
  Save,
  Copy,
  Trash2,
  FolderPlus,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useFieldOps, fieldOpsActions, BOQProposal } from '../lib/fieldOpsStore';
import {
  calculateKakinadaNorms,
  BUILDING_TYPE_META,
  NormBuildingType,
  CustomSetbacksFt,
} from '../lib/apBuildingNorms';
import { Project } from '../types';

interface BOQEstimatorViewProps {
  onCreateProject?: (project: Project) => void;
}

export const BOQEstimatorView: React.FC<BOQEstimatorViewProps> = ({ onCreateProject }) => {
  const ops = useFieldOps();
  const savedProposals = ops.boqProposals;
  // Input parameters - Defaulted to 0 with manual entry
  const [plotWidth, setPlotWidth] = useState<number>(0);
  const [plotLength, setPlotLength] = useState<number>(0);
  const [floors, setFloors] = useState<number>(0);
  const [builtUpPerFloor, setBuiltUpPerFloor] = useState<number>(0);
  const [finishQuality, setFinishQuality] = useState<'Standard' | 'Premium' | 'Luxury'>('Standard');
  const [contractorMarginPct, setContractorMarginPct] = useState<number>(0);
  const [clientName, setClientName] = useState<string>('');
  const [projectName, setProjectName] = useState<string>('');

  // Kakinada / AP G.O. 119 Building Norms auto-calculator state
  const [useGovtNorms, setUseGovtNorms] = useState<boolean>(true);
  const [buildingType, setBuildingType] = useState<NormBuildingType>('individual');
  const [floorsAboveGround, setFloorsAboveGround] = useState<number>(3); // default G+3
  const [roadWidthM, setRoadWidthM] = useState<number>(9);
  const [hasStilt, setHasStilt] = useState<boolean>(false);

  // Customizable setback, per-floor area & unit-rate overrides
  const [showCustomize, setShowCustomize] = useState<boolean>(false);
  const [customSetbacks, setCustomSetbacks] = useState<CustomSetbacksFt>({});
  const [customFloorAreas, setCustomFloorAreas] = useState<Record<number, number | null>>({});
  const [customRates, setCustomRates] = useState<{
    cement?: number;
    steel?: number;
    sand?: number;
    agg?: number;
    brick?: number;
    tile?: number;
    woodwork?: number;
    paint?: number;
    sanitary?: number;
    shuttering?: number;
    mep?: number;
    labour?: number;
  }>({});

  const hasCustomRates = Object.values(customRates).some((v) => typeof v === 'number');
  const hasCustomSetbacks = Object.values(customSetbacks).some((v) => typeof v === 'number');
  const hasCustomFloorAreas = Object.values(customFloorAreas).some((v) => typeof v === 'number');

  const [showPdfModal, setShowPdfModal] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!showPdfModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPdfModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPdfModal]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const norms = calculateKakinadaNorms({
    plotWidthFt: plotWidth,
    plotLengthFt: plotLength,
    floorsAboveGround,
    roadWidthM,
    buildingType,
    hasStilt,
    customSetbacksFt: customSetbacks,
    customFloorAreasSqFt: Array.from(
      { length: hasStilt ? Math.max(1, floorsAboveGround) : floorsAboveGround + 1 },
      (_, i) => customFloorAreas[i] ?? null
    ),
  });

  const activeFloors = useGovtNorms ? norms.habitableFloors : Math.max(0, floors || 0);
  const activePerFloorSqFt = useGovtNorms ? norms.footprintSqFt : Math.max(0, builtUpPerFloor || 0);
  const totalBuiltUpArea = useGovtNorms
    ? norms.effectiveBoqAreaSqFt
    : activePerFloorSqFt * activeFloors;
  const plotAreaSqFt = Math.max(0, plotWidth || 0) * Math.max(0, plotLength || 0);
  const plotAreaSqYds = plotAreaSqFt > 0 ? (plotAreaSqFt / 9).toFixed(1) : '0';

  const TIER_RATES = {
    Standard: { tile: 85, woodwork: 180, paint: 115, sanitary: 110, shuttering: 120, mep: 210, labour: 420 },
    Premium: { tile: 135, woodwork: 270, paint: 170, sanitary: 195, shuttering: 140, mep: 290, labour: 480 },
    Luxury: { tile: 220, woodwork: 420, paint: 260, sanitary: 330, shuttering: 175, mep: 410, labour: 560 },
  } as const;

  // Base structural rates (customizable; defaults grounded in IS 456 / AP-TS turnkey norms)
  const CEMENT_RATE = customRates.cement ?? 390;
  const STEEL_RATE = customRates.steel ?? 66000;
  const SAND_RATE = customRates.sand ?? 4200;
  const AGG_RATE = customRates.agg ?? 3400;
  const BRICK_RATE = customRates.brick ?? 9.5;
  const BASE_STRUCTURAL_PER_SQFT = 0.45 * CEMENT_RATE + 0.0038 * STEEL_RATE + 0.018 * SAND_RATE + 0.015 * AGG_RATE + 8.2 * BRICK_RATE;

  const tierEstimateRate = (tier: 'Standard' | 'Premium' | 'Luxury') => {
    const t = TIER_RATES[tier];
    return Math.round(
      BASE_STRUCTURAL_PER_SQFT +
        (customRates.tile ?? t.tile) * 1.2 +
        (customRates.woodwork ?? t.woodwork) +
        (customRates.paint ?? t.paint) +
        (customRates.sanitary ?? t.sanitary) +
        (customRates.shuttering ?? t.shuttering) +
        (customRates.mep ?? t.mep) +
        (customRates.labour ?? t.labour)
    );
  };

  const baseTr = TIER_RATES[finishQuality];
  const tr = {
    tile: customRates.tile ?? baseTr.tile,
    woodwork: customRates.woodwork ?? baseTr.woodwork,
    paint: customRates.paint ?? baseTr.paint,
    sanitary: customRates.sanitary ?? baseTr.sanitary,
    shuttering: customRates.shuttering ?? baseTr.shuttering,
    mep: customRates.mep ?? baseTr.mep,
    labour: customRates.labour ?? baseTr.labour,
  };

  // Single source of truth used by UI table, jsPDF download, and Print iframe
  const cementBags = totalBuiltUpArea > 0 ? Math.round(totalBuiltUpArea * 0.45) : 0;
  const cementCost = cementBags * CEMENT_RATE;

  const steelTons = totalBuiltUpArea > 0 ? Number(((totalBuiltUpArea * 3.8) / 1000).toFixed(2)) : 0;
  const steelCost = Math.round(steelTons * STEEL_RATE);

  const sandBrass = totalBuiltUpArea > 0 ? Number((totalBuiltUpArea * 0.018).toFixed(1)) : 0;
  const sandCost = Math.round(sandBrass * SAND_RATE);

  const aggregateBrass = totalBuiltUpArea > 0 ? Number((totalBuiltUpArea * 0.015).toFixed(1)) : 0;
  const aggregateCost = Math.round(aggregateBrass * AGG_RATE);

  const brickPcs = totalBuiltUpArea > 0 ? Math.round(totalBuiltUpArea * 8.2) : 0;
  const brickCost = Math.round(brickPcs * BRICK_RATE);

  const tileSqFt = totalBuiltUpArea > 0 ? Math.round(totalBuiltUpArea * 1.2) : 0;
  const tileRate = tr.tile;
  const tileCost = tileSqFt * tileRate;

  const woodworkCost = totalBuiltUpArea * tr.woodwork;
  const paintCost = totalBuiltUpArea * tr.paint;
  const sanitaryCost = totalBuiltUpArea * tr.sanitary;
  const shutteringCost = totalBuiltUpArea * tr.shuttering;

  const mepRate = tr.mep;
  const mepCost = totalBuiltUpArea * mepRate;

  const labourRate = tr.labour;
  const labourCost = totalBuiltUpArea * labourRate;

  const boqItems = [
    { desc: 'UltraTech PPC / OPC 53 Grade Cement', cat: 'Cement', qtyText: cementBags.toLocaleString('en-IN'), unit: '50kg Bags', rateText: CEMENT_RATE.toLocaleString('en-IN'), amount: cementCost },
    { desc: 'Tata Tiscon Fe 550D TMT Reinforcement Steel', cat: 'Steel', qtyText: steelTons.toString(), unit: 'Metric Ton', rateText: STEEL_RATE.toLocaleString('en-IN'), amount: steelCost },
    { desc: 'Zone-II Washed River Sand / M-Sand', cat: 'Sand', qtyText: sandBrass.toString(), unit: 'Brass', rateText: SAND_RATE.toLocaleString('en-IN'), amount: sandCost },
    { desc: '20mm Granite Blue Metal Aggregate', cat: 'Aggregates', qtyText: aggregateBrass.toString(), unit: 'Brass', rateText: AGG_RATE.toLocaleString('en-IN'), amount: aggregateCost },
    { desc: 'First-Class Wirecut Clay / AAC Bricks', cat: 'Masonry', qtyText: brickPcs.toLocaleString('en-IN'), unit: 'Pcs', rateText: BRICK_RATE.toFixed(2), amount: brickCost },
    { desc: 'Vitrified Flooring & Wall Tiles (incl. 20% wastage)', cat: 'Finishes', qtyText: tileSqFt.toLocaleString('en-IN'), unit: 'Sq.Ft', rateText: tileRate.toLocaleString('en-IN'), amount: tileCost },
    { desc: 'Doors, Windows, UPVC & Woodwork', cat: 'Woodwork', qtyText: totalBuiltUpArea.toLocaleString('en-IN'), unit: 'Sq.Ft', rateText: tr.woodwork.toLocaleString('en-IN'), amount: woodworkCost },
    { desc: 'Painting, Putty & Terrace Waterproofing', cat: 'Painting', qtyText: totalBuiltUpArea.toLocaleString('en-IN'), unit: 'Sq.Ft', rateText: tr.paint.toLocaleString('en-IN'), amount: paintCost },
    { desc: 'Sanitaryware, CP Fittings & Kitchen Platform', cat: 'Sanitary', qtyText: totalBuiltUpArea.toLocaleString('en-IN'), unit: 'Sq.Ft', rateText: tr.sanitary.toLocaleString('en-IN'), amount: sanitaryCost },
    { desc: 'Excavation, PCC, Shuttering & Misc. Civil', cat: 'Shuttering', qtyText: totalBuiltUpArea.toLocaleString('en-IN'), unit: 'Sq.Ft', rateText: tr.shuttering.toLocaleString('en-IN'), amount: shutteringCost },
    { desc: 'Concealed MEP (Polycab & Supreme CPVC)', cat: 'Services', qtyText: totalBuiltUpArea.toLocaleString('en-IN'), unit: 'Sq.Ft', rateText: mepRate.toLocaleString('en-IN'), amount: mepCost },
    { desc: 'Direct Civil & Structural Labour Wages', cat: 'Labour', qtyText: totalBuiltUpArea.toLocaleString('en-IN'), unit: 'Sq.Ft', rateText: labourRate.toLocaleString('en-IN'), amount: labourCost },
  ];

  const totalMaterialCost = boqItems.slice(0, -1).reduce((sum, item) => sum + item.amount, 0);
  const directCivilCost = totalMaterialCost + labourCost;
  const safeMarginPct = Math.min(100, Math.max(0, contractorMarginPct || 0));
  const contractorMargin = Math.round(directCivilCost * (safeMarginPct / 100));
  const grandQuotationTotal = directCivilCost + contractorMargin;
  const ratePerSqFt = totalBuiltUpArea > 0 ? Math.round(grandQuotationTotal / totalBuiltUpArea) : 0;

  // Direct 1-Click PDF Download using jsPDF (Issue Fixed: No popup blocker, direct file download)
  const handleDownloadPdf = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const quotationRef = `VT-QUOT-${Date.now().toString().slice(-6)}`;
      const todayDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      const client = clientName.trim() || 'Valued Client';
      const project = projectName.trim() || 'Residential Construction Turnkey';

      // Top Dark Header Bar
      doc.setFillColor(15, 23, 42); // #0f172a
      doc.rect(0, 0, 210, 24, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('VT DEVELOPERS', 14, 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(56, 189, 248); // sky-400
      doc.text('ENGINEERING EXCELLENCE · TURNKEY CIVIL CONSTRUCTION', 14, 18);

      doc.setFontSize(8);
      doc.setTextColor(226, 232, 240);
      doc.text(`REF: ${quotationRef}`, 196, 11, { align: 'right' });
      doc.text(`DATE: ${todayDate}`, 196, 17, { align: 'right' });

      // Particulars Boxes
      let y = 32;

      // Box 1: Client & Project Info
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, y, 88, 28, 2, 2, 'FD');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('CLIENT & PROPOSAL DETAILS', 18, y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Client: ${client}`, 18, y + 12);
      doc.text(`Project: ${project}`, 18, y + 17);
      doc.text(`Finish Tier: ${finishQuality} Specification`, 18, y + 22);

      // Box 2: Site Dimensions & Built-Up Area
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(108, y, 88, 28, 2, 2, 'FD');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('SITE & AREA SPECIFICATIONS', 112, y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Plot: ${plotWidth} ft x ${plotLength} ft (${plotAreaSqFt} sq.ft / ${plotAreaSqYds} sq.yds)`, 112, y + 12);
      doc.text(
        useGovtNorms
          ? `Floors: ${activeFloors} (${hasStilt ? 'Stilt + ' : ''}G+${floorsAboveGround}) · ${BUILDING_TYPE_META[buildingType].label}`
          : `Floors: ${activeFloors} Floors (G+${Math.max(0, activeFloors - 1)})`,
        112,
        y + 17
      );
      doc.text(`Total Built-up Area: ${totalBuiltUpArea.toLocaleString()} sq.ft`, 112, y + 22);

      y += 34;

      // Table Title Banner
      doc.setFillColor(241, 245, 249);
      doc.rect(14, y, 182, 7, 'F');
      doc.setFillColor(2, 132, 199);
      doc.rect(14, y, 2.5, 7, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('ITEMIZED BILL OF QUANTITIES (BOQ) & MATERIAL RATE BREAKDOWN', 19, y + 5);

      y += 9;

      // Table Header
      doc.setFillColor(15, 23, 42);
      doc.rect(14, y, 182, 7, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text('ITEM DESCRIPTION', 16, y + 5);
      doc.text('CATEGORY', 80, y + 5);
      doc.text('QUANTITY', 118, y + 5, { align: 'right' });
      doc.text('UNIT', 124, y + 5);
      doc.text('UNIT RATE (INR)', 162, y + 5, { align: 'right' });
      doc.text('AMOUNT (INR)', 194, y + 5, { align: 'right' });

      y += 7;

      // Table Rows (single source of truth)
      const items = boqItems.map((item) => ({
        desc: item.desc,
        cat: item.cat,
        qty: item.qtyText,
        unit: item.unit,
        rate: item.rateText,
        amt: item.amount.toLocaleString('en-IN'),
      }));

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);

      items.forEach((item, index) => {
        if (index % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, y, 182, 6.5, 'F');
        }
        doc.setDrawColor(241, 245, 249);
        doc.line(14, y + 6.5, 196, y + 6.5);

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.text(item.desc, 16, y + 4.5);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(item.cat, 80, y + 4.5);
        doc.text(item.qty, 118, y + 4.5, { align: 'right' });
        doc.text(item.unit, 124, y + 4.5);
        doc.text(`INR ${item.rate}`, 162, y + 4.5, { align: 'right' });
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.text(`INR ${item.amt}`, 194, y + 4.5, { align: 'right' });

        y += 6.5;
      });

      y += 5;

      // Financial Summary Box
      const summaryX = 110;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(summaryX, y, 86, 32, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);

      doc.text('Direct Materials Cost:', summaryX + 4, y + 6);
      doc.text(`INR ${totalMaterialCost.toLocaleString()}`, 192, y + 6, { align: 'right' });

      doc.text('Direct Site Labour:', summaryX + 4, y + 11);
      doc.text(`INR ${labourCost.toLocaleString()}`, 192, y + 11, { align: 'right' });

      doc.text(`Contractor Margin (${contractorMarginPct}%):`, summaryX + 4, y + 16);
      doc.text(`+INR ${contractorMargin.toLocaleString()}`, 192, y + 16, { align: 'right' });

      // Grand Total Highlight
      doc.setFillColor(15, 23, 42);
      doc.rect(summaryX, y + 20, 86, 12, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('GRAND TOTAL ESTIMATE:', summaryX + 4, y + 26);
      doc.setFontSize(10);
      doc.text(`INR ${grandQuotationTotal.toLocaleString('en-IN')}`, 192, y + 26, { align: 'right' });

      doc.setFontSize(7.5);
      doc.setTextColor(56, 189, 248);
      doc.text(`Unit Rate: INR ${ratePerSqFt.toLocaleString()} / sq.ft`, summaryX + 4, y + 30);

      // Left terms box
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text('STATUTORY & IS 456 TERMS:', 14, y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text('1. Grounded in IS 456:2000 plain & reinforced concrete standards.', 14, y + 11);
      doc.text('2. Concrete cube compressive strength verified at 7, 14, and 28 days.', 14, y + 16);
      doc.text('3. Milestones: 10% Advance, 20% Plinth, 40% Slabs, 20% MEP, 10% Handover.', 14, y + 21);
      doc.text('4. Quotation valid for 30 calendar days from issuance.', 14, y + 26);

      // Sign-off section
      y += 42;
      doc.setDrawColor(203, 213, 225);
      doc.line(14, y + 12, 65, y + 12);
      doc.line(145, y + 12, 196, y + 12);

      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Client Acceptance Signature', 14, y + 16);
      doc.text('For VT Developers (Authorized)', 145, y + 16);

      // Footer bar
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 287, 210, 10, 'F');
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(7);
      doc.text('VT BuildOS ERP · Confidential Client Commercial Quotation · Powered by VT Developers', 105, 293, { align: 'center' });

      // Save and trigger browser download
      const safeFileName = `VT-Quotation-${(clientName.trim() || 'Client').replace(/[^a-zA-Z0-9_-]/g, '_')}-${quotationRef}.pdf`;
      doc.save(safeFileName);
      setShowPdfModal(false);
    } catch (err) {
      console.error('Failed to generate PDF with jsPDF:', err);
      // Fallback to print
      handlePrintPdf();
    }
  };

  // Popup-blocker-free hidden iframe printing
  const handlePrintPdf = () => {
    const todayDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const quotationRef = `VT-QUOT-${Date.now().toString().slice(-6)}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>VT Developers - Client Quotation ${quotationRef}</title>
        <style>
          body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1e293b; margin: 40px; font-size: 13px; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 25px; }
          .brand { font-size: 24px; font-weight: 800; color: #0f172a; }
          .tagline { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
          .meta { text-align: right; font-size: 11px; color: #475569; }
          .section-title { font-size: 14px; font-weight: bold; background: #f1f5f9; padding: 6px 10px; margin: 20px 0 10px 0; border-left: 4px solid #0284c7; }
          .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px; font-size: 12px; }
          .info-box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 6px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
          th { background: #0f172a; color: #ffffff; text-align: left; padding: 8px 10px; font-weight: 600; }
          td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; }
          .text-right { text-align: right; }
          .font-mono { font-family: monospace; }
          .totals-table { width: 350px; margin-left: auto; margin-top: 20px; }
          .totals-table td { padding: 6px 10px; }
          .grand-total { font-size: 15px; font-weight: bold; background: #0f172a; color: #ffffff; }
          .terms { font-size: 11px; color: #64748b; margin-top: 40px; border-top: 1px solid #cbd5e1; padding-top: 15px; }
          @media print {
            body { margin: 20px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">VT DEVELOPERS</div>
            <div class="tagline">Engineering Excellence · Turnkey Construction · ERP</div>
            <div style="font-size: 11px; color: #475569; margin-top: 4px;">Registered Head Office: Andhra Pradesh, India</div>
          </div>
          <div class="meta">
            <div><strong>QUOTATION REF:</strong> ${quotationRef}</div>
            <div><strong>DATE:</strong> ${todayDate}</div>
            <div><strong>VALIDITY:</strong> 30 Days</div>
          </div>
        </div>

        <div class="info-grid">
          <div class="info-box">
            <strong>CLIENT & PROJECT PARTICULARS:</strong><br/>
            <strong>Client Name:</strong> ${clientName || 'Valued Client'}<br/>
            <strong>Project Name:</strong> ${projectName || 'Residential Construction'}<br/>
            <strong>Specifications:</strong> ${finishQuality} Finish Package
          </div>
          <div class="info-box">
            <strong>SITE & STRUCTURAL PARTICULARS:</strong><br/>
            <strong>Plot Dimensions:</strong> ${plotWidth} ft x ${plotLength} ft (${plotAreaSqFt} sq.ft / ${plotAreaSqYds} sq.yds)<br/>
            <strong>Number of Floors:</strong> ${
              useGovtNorms
                ? `${activeFloors} (${hasStilt ? 'Stilt + ' : ''}G+${floorsAboveGround}) · ${BUILDING_TYPE_META[buildingType].label}`
                : `${activeFloors} Floors (G+${Math.max(0, activeFloors - 1)})`
            }<br/>
            <strong>Total Built-Up Area:</strong> ${totalBuiltUpArea.toLocaleString()} sq.ft
          </div>
        </div>

        <div class="section-title">BILL OF QUANTITIES (BOQ) & MATERIAL RATE BREAKDOWN</div>
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Category</th>
              <th class="text-right">Quantity</th>
              <th>Unit</th>
              <th class="text-right">Rate (₹)</th>
              <th class="text-right">Total Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${boqItems
              .map(
                (item) => `
            <tr>
              <td><strong>${item.desc}</strong></td>
              <td>${item.cat}</td>
              <td class="text-right font-mono">${item.qtyText}</td>
              <td>${item.unit}</td>
              <td class="text-right font-mono">₹${item.rateText}</td>
              <td class="text-right font-mono">₹${item.amount.toLocaleString('en-IN')}</td>
            </tr>`
              )
              .join('')}
          </tbody>
        </table>

        <table class="totals-table">
          <tr>
            <td>Total Direct Materials Cost:</td>
            <td class="text-right font-mono">₹${totalMaterialCost.toLocaleString()}</td>
          </tr>
          <tr>
            <td>Direct Site Labour & Shuttering:</td>
            <td class="text-right font-mono">₹${labourCost.toLocaleString()}</td>
          </tr>
          <tr>
            <td>Subtotal Direct Construction:</td>
            <td class="text-right font-mono"><strong>₹${directCivilCost.toLocaleString()}</strong></td>
          </tr>
          <tr>
            <td>Builder Overhead & Margin (${contractorMarginPct}%):</td>
            <td class="text-right font-mono">+₹${contractorMargin.toLocaleString()}</td>
          </tr>
          <tr class="grand-total">
            <td>GRAND TOTAL ESTIMATE:</td>
            <td class="text-right font-mono">₹${grandQuotationTotal.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td colspan="2" style="font-size: 11px; text-align: right; color: #475569; padding-top: 4px;">
              Effective Unit Rate: <strong>₹${ratePerSqFt.toLocaleString()} / sq.ft</strong>
            </td>
          </tr>
        </table>

        <div class="terms">
          <strong>TERMS & CONDITIONS:</strong><br/>
          1. Rates are grounded in IS 456 / IS 875 Indian Standard structural civil guidelines.<br/>
          2. Steel and cement variances beyond ±5% will be adjusted based on prevailing market vouchers.<br/>
          3. Payment milestone schedule: 10% Advance on Agreement, 20% Foundation, 40% Floor Slabs, 20% Plastering & MEP, 10% Handover.
        </div>
      </body>
      </html>
    `;

    // Use invisible iframe to bypass popup blockers entirely
    const existingIframe = document.getElementById('vt-quotation-iframe');
    if (existingIframe) {
      existingIframe.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'vt-quotation-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(htmlContent);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      }, 250);
    }
    setShowPdfModal(false);
  };

  const handleSaveProposal = () => {
    if (totalBuiltUpArea <= 0) {
      showNotice('Enter floors and area per floor before saving an estimate.');
      return;
    }
    const created = fieldOpsActions.saveBOQProposal({
      clientName: clientName.trim() || 'Valued Client',
      projectName: projectName.trim() || 'Residential Construction Turnkey',
      plotWidth,
      plotLength,
      floors: activeFloors,
      builtUpPerFloor: activePerFloorSqFt,
      finishQuality,
      contractorMarginPct,
      totalBuiltUpArea,
      grandTotal: grandQuotationTotal,
      ratePerSqFt,
    });
    showNotice(`Saved estimate ${created.refCode}`);
  };

  const handleReopenProposal = (p: BOQProposal) => {
    setUseGovtNorms(false);
    setClientName(p.clientName);
    setProjectName(p.projectName);
    setPlotWidth(p.plotWidth);
    setPlotLength(p.plotLength);
    setFloors(p.floors);
    setBuiltUpPerFloor(p.builtUpPerFloor);
    setFinishQuality(p.finishQuality);
    setContractorMarginPct(p.contractorMarginPct);
    showNotice(`Loaded ${p.refCode} into estimator`);
  };

  const handlePromoteToProject = (p: BOQProposal) => {
    if (!onCreateProject) return;
    const newId = `PRJ-${Date.now().toString().slice(-4)}`;
    const project: Project = {
      id: newId,
      code: newId,
      name: p.projectName,
      client: p.clientName,
      location: 'Hyderabad',
      siteAddress: 'Site address pending survey',
      plotDimensions: `${p.plotWidth} ft x ${p.plotLength} ft`,
      buildingType: 'Residential',
      floors: Math.max(1, p.floors),
      contractAmount: p.grandTotal,
      budget: p.grandTotal,
      spent: 0,
      progress: 0,
      status: 'Design',
      startDate: new Date().toISOString().slice(0, 10),
      completionDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      projectManager: 'Owner / Admin',
      teamSize: 0,
      cpi: 1.0,
      spi: 1.0,
      image: 'https://images.unsplash.com/photo-1541888946425-d0fbb18015f6?auto=format&fit=crop&w=800&q=80',
    };
    fieldOpsActions.linkBOQProposalProject(p.id, newId);
    onCreateProject(project);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2.5 rounded-2xl bg-[#0E1424] border border-cyan-400/40 text-cyan-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">BOQ & Construction Cost Estimator</h1>
              <p className="text-xs text-slate-400">
                Parametric quantity surveying engine grounded in IS 456 construction standards
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={handleSaveProposal}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0E1424] hover:bg-[#162038] border border-cyan-400/40 text-cyan-300 font-bold text-xs transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Estimate</span>
          </button>
          <button
            onClick={() => setShowPdfModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4 stroke-[3]" />
            <span>Export Client Quotation PDF</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-slate-400 hover:text-white cursor-pointer" aria-label="Dismiss">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Input Parameters Section - Solid Surface, Default 0 with manual typing */}
      <div className="bg-[#0E1424] p-6 rounded-3xl border border-white/5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>1. Site Dimensions &amp; Kakinada Govt Norms (G.O. 119)</span>
            </h3>
            <label className="inline-flex items-center gap-2 text-[11px] font-semibold cursor-pointer px-3 py-1 rounded-full bg-[#090D16] border border-cyan-400/30 text-cyan-300">
              <input
                type="checkbox"
                checked={useGovtNorms}
                onChange={(e) => setUseGovtNorms(e.target.checked)}
              />
              <span>Auto-Calc Kakinada (AP G.O. 119) Setbacks</span>
            </label>
          </div>

          <span className="text-[11px] text-slate-400 font-mono whitespace-nowrap">
            {useGovtNorms ? `KMC / KUDA · ${BUILDING_TYPE_META[buildingType].label}` : 'Manual Area Mode'}
          </span>
        </div>

        {/* Building Type & G+N Selector (Individual / Group House / Apartment) */}
        {useGovtNorms && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#090D16] border border-white/10 space-y-4 text-xs">
            {/* Row 1: Spacious 50/50 split for Building Type & Floor Config */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 font-medium">Building Type</span>
                  <span className="text-[10px] font-mono text-slate-400">AP G.O. 119</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#0E1424] border border-white/10">
                  {(['individual', 'group', 'apartment'] as NormBuildingType[]).map((bt) => {
                    const active = buildingType === bt;
                    const shortLabel = bt === 'individual' ? 'Individual' : bt === 'group' ? 'Group' : 'Apartment';
                    return (
                      <button
                        key={bt}
                        type="button"
                        onClick={() => {
                          setBuildingType(bt);
                          if (bt === 'apartment') setHasStilt(true);
                        }}
                        className={`min-h-[38px] px-1.5 sm:px-2.5 rounded-xl text-[11px] transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center ${
                          active
                            ? 'vt-accent-btn font-bold shadow-xs'
                            : 'font-semibold text-slate-300 hover:text-white'
                        }`}
                      >
                        <span className="sm:hidden">{shortLabel}</span>
                        <span className="hidden sm:inline">{BUILDING_TYPE_META[bt].label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 font-medium">Floor Config</span>
                  <span
                    className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full"
                    style={
                      floorsAboveGround > 3
                        ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                        : { color: 'var(--vt-muted)' }
                    }
                  >
                    {hasStilt ? `Stilt + G+${floorsAboveGround}` : `G+${floorsAboveGround}`} · {activeFloors} {activeFloors === 1 ? 'floor' : 'floors'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 p-1 rounded-2xl bg-[#0E1424] border border-white/10">
                  {[0, 1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setFloorsAboveGround(n)}
                      className={`min-h-[38px] px-1.5 sm:px-2 rounded-xl text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center ${
                        floorsAboveGround === n
                          ? 'vt-accent-btn font-bold shadow-xs'
                          : 'font-semibold text-slate-300 hover:text-white'
                      }`}
                    >
                      G+{n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFloorsAboveGround((prev) => (prev <= 3 ? 4 : prev))}
                    className={`min-h-[38px] px-1.5 sm:px-2 rounded-xl text-[11px] transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center ${
                      floorsAboveGround > 3
                        ? 'vt-accent-btn font-bold shadow-xs'
                        : 'font-semibold text-slate-300 hover:text-white'
                    }`}
                  >
                    {floorsAboveGround > 3 ? `G+${floorsAboveGround}` : 'Custom'}
                  </button>
                </div>
              </div>
            </div>

            {/* Row 2: Road Width, Stilt Parking, Custom G+ Stepper & Customize Drawer Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label htmlFor="boq-road-width" className="text-[11px] text-slate-400 font-medium whitespace-nowrap">
                    Road Width
                  </label>
                  <div className="relative inline-flex items-center">
                    <select
                      id="boq-road-width"
                      value={roadWidthM}
                      onChange={(e) => setRoadWidthM(Number(e.target.value))}
                      className="appearance-none py-[9px] pl-3 pr-8 bg-[#0E1424] border border-white/10 rounded-xl text-[11px] leading-4 text-white font-mono focus:outline-none cursor-pointer"
                    >
                      <option value={9}>≤ 9m (30 ft)</option>
                      <option value={12}>9–12m (40 ft)</option>
                      <option value={18}>12–18m (60 ft)</option>
                      <option value={24}>18m+ (60+ ft)</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                <label className="h-9 px-3 rounded-xl border border-white/10 bg-[#0E1424] inline-flex items-center gap-2 cursor-pointer text-[11px] text-slate-200 font-semibold whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={hasStilt}
                    onChange={(e) => setHasStilt(e.target.checked)}
                  />
                  <span>Stilt Parking</span>
                </label>

                {floorsAboveGround > 3 && (
                  <div className="h-9 px-2 rounded-xl border border-white/15 bg-[#0E1424] inline-flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 pl-1 whitespace-nowrap">Floors:</span>
                    <button
                      type="button"
                      aria-label="Decrease custom floors"
                      onClick={() => setFloorsAboveGround((prev) => Math.max(0, prev - 1))}
                      className="w-6 h-6 rounded-lg bg-[#090D16] border border-white/15 text-slate-200 font-mono font-bold cursor-pointer flex items-center justify-center"
                    >
                      −
                    </button>
                    <span className="min-w-[36px] text-center text-[11px] font-mono font-bold text-white">
                      G+{floorsAboveGround}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase custom floors"
                      onClick={() => setFloorsAboveGround((prev) => Math.min(20, prev + 1))}
                      className="w-6 h-6 rounded-lg bg-[#090D16] border border-white/15 text-slate-200 font-mono font-bold cursor-pointer flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowCustomize((prev) => !prev)}
                className="h-9 px-3.5 rounded-xl bg-[#0E1424] hover:bg-[#162038] border border-cyan-400/30 text-cyan-300 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  {showCustomize ? 'Hide Customize' : 'Customize Setbacks, Floors & Rates'}
                  {(hasCustomSetbacks || hasCustomFloorAreas || hasCustomRates) ? ' ●' : ''}
                </span>
              </button>
            </div>

            {/* Live Computed Setbacks & Buildable Area Summary */}
            {plotAreaSqFt > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-white/5 text-[11px]">
                <div className="p-2.5 rounded-xl bg-[#0E1424] border border-white/5">
                  <div className="text-slate-400">Setbacks (F / R / S)</div>
                  <div className="font-mono font-bold text-white mt-0.5">
                    {norms.frontSetbackM}m / {norms.rearSetbackM}m / {norms.sideSetbackM}m
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    ({norms.frontSetbackFt}&prime; / {norms.rearSetbackFt}&prime; / {norms.sideSetbackFt}&prime;)
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#0E1424] border border-white/5">
                  <div className="text-slate-400">Net Footprint / Floor</div>
                  <div className="font-mono font-bold text-cyan-300 mt-0.5">
                    {norms.footprintSqFt.toLocaleString('en-IN')} sq.ft
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {norms.buildableWidthFt}&prime; × {norms.buildableLengthFt}&prime; ({norms.coveragePct}% cov.)
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#0E1424] border border-white/5">
                  <div className="text-slate-400">Habitable Built-Up</div>
                  <div className="font-mono font-bold text-emerald-400 mt-0.5">
                    {norms.netBuiltUpTotalSqFt.toLocaleString('en-IN')} sq.ft
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {hasStilt ? `Stilt + ${norms.habitableFloors} flr` : `G+${floorsAboveGround} (${norms.habitableFloors} flr)`} · {norms.buildingHeightM}m
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#0E1424] border border-white/5">
                  <div className="text-slate-400">BOQ Area Basis</div>
                  <div className="font-mono font-bold text-white mt-0.5">
                    {norms.effectiveBoqAreaSqFt.toLocaleString('en-IN')} sq.ft
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {hasStilt ? `Incl. 55% stilt (${norms.stiltParkingSqFt.toLocaleString('en-IN')} sqft)` : BUILDING_TYPE_META[buildingType].commonAreaPct > 0 ? `${BUILDING_TYPE_META[buildingType].commonAreaPct}% common norm` : 'Net habitable slab'}
                  </div>
                </div>
              </div>
            )}

            {norms.warnings.length > 0 && (
              <div className="rounded-xl px-3 py-2 bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] space-y-0.5">
                {norms.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            <div className="text-[10px] text-slate-400">
              {norms.applicableRule} · Reference preliminary estimate — verify final sanction with a licensed AP architect / KMC DPMS.
            </div>

            {showCustomize && (
              <div className="p-4 rounded-2xl bg-[#0E1424] border border-cyan-400/30 space-y-4 text-xs">
                {/* Custom Setbacks (ft) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-white">Custom Setbacks (ft) — Front, Rear, Left, Right</span>
                    <button
                      type="button"
                      onClick={() => setCustomSetbacks({})}
                      className="text-[11px] font-mono text-cyan-300 underline cursor-pointer"
                    >
                      Reset to Govt Norms
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(
                      [
                        { key: 'front', label: 'Front (ft)', placeholder: norms.frontSetbackFt },
                        { key: 'rear', label: 'Rear (ft)', placeholder: norms.rearSetbackFt },
                        { key: 'left', label: 'Left Side (ft)', placeholder: norms.leftSetbackFt },
                        { key: 'right', label: 'Right Side (ft)', placeholder: norms.rightSetbackFt },
                      ] as const
                    ).map((s) => (
                      <div key={s.key}>
                        <label className="text-[10px] text-slate-400 block mb-1">{s.label}</label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={customSetbacks[s.key] ?? ''}
                          placeholder={String(s.placeholder)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomSetbacks((prev) => ({
                              ...prev,
                              [s.key]: val === '' ? null : Math.max(0, Number(val)),
                            }));
                          }}
                          className="w-full bg-[#090D16] border border-white/10 rounded-xl px-2.5 py-2 text-white font-mono focus:outline-none"
                        />
                      </div>
                    ))}
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Upper Floors (G+N)</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={1}
                        value={floorsAboveGround}
                        onChange={(e) => setFloorsAboveGround(Math.min(20, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
                        className="w-full bg-[#090D16] border border-white/10 rounded-xl px-2.5 py-2 text-white font-mono focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Custom Area Per Floor (for partial terrace / penthouse / stepped slabs) */}
                <div className="space-y-2 pt-3 border-t border-white/5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-white">Custom Area per Floor (sq.ft) — e.g. partial top floor</span>
                    <button
                      type="button"
                      onClick={() => setCustomFloorAreas({})}
                      className="text-[11px] font-mono text-cyan-300 underline cursor-pointer"
                    >
                      Reset Equal Floors
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    {Array.from({ length: norms.habitableFloors }, (_, idx) => {
                      const floorLabel = hasStilt
                        ? `Floor ${idx + 1}`
                        : idx === 0
                        ? 'Ground Floor'
                        : `Floor ${idx}`;
                      return (
                        <div key={idx}>
                          <label className="text-[10px] text-slate-400 block mb-1">{floorLabel}</label>
                          <input
                            type="number"
                            min={0}
                            value={customFloorAreas[idx] ?? ''}
                            placeholder={String(norms.footprintSqFt)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomFloorAreas((prev) => ({
                                ...prev,
                                [idx]: val === '' ? null : Math.max(0, Number(val)),
                              }));
                            }}
                            className="w-full bg-[#090D16] border border-white/10 rounded-xl px-2.5 py-2 text-white font-mono focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Unit Rates */}
                <div className="space-y-2 pt-3 border-t border-white/5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-white">Custom Material &amp; Labour Rates (₹)</span>
                    <button
                      type="button"
                      onClick={() => setCustomRates({})}
                      className="text-[11px] font-mono text-cyan-300 underline cursor-pointer"
                    >
                      Reset to Default Rates
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    {(
                      [
                        { key: 'cement', label: 'Cement / Bag', def: 390 },
                        { key: 'steel', label: 'Steel / MT', def: 66000 },
                        { key: 'sand', label: 'Sand / Brass', def: 4200 },
                        { key: 'agg', label: 'Agg. / Brass', def: 3400 },
                        { key: 'brick', label: 'Brick / Pc', def: 9.5 },
                        { key: 'tile', label: 'Tiles / sqft', def: baseTr.tile },
                        { key: 'woodwork', label: 'Woodwork / sqft', def: baseTr.woodwork },
                        { key: 'paint', label: 'Painting / sqft', def: baseTr.paint },
                        { key: 'sanitary', label: 'Sanitary / sqft', def: baseTr.sanitary },
                        { key: 'shuttering', label: 'Shuttering / sqft', def: baseTr.shuttering },
                        { key: 'mep', label: 'MEP / sqft', def: baseTr.mep },
                        { key: 'labour', label: 'Labour / sqft', def: baseTr.labour },
                      ] as const
                    ).map((r) => (
                      <div key={r.key}>
                        <label className="text-[10px] text-slate-400 block mb-1">{r.label}</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={customRates[r.key] ?? ''}
                          placeholder={String(r.def)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomRates((prev) => ({
                              ...prev,
                              [r.key]: val === '' ? undefined : Math.max(0, Number(val)),
                            }));
                          }}
                          className="w-full bg-[#090D16] border border-white/10 rounded-xl px-2.5 py-2 text-white font-mono focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Client Name</label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Srikanth Varma"
              className="w-full bg-[#090D16] border border-white/10 rounded-2xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Project / Proposal Name</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. Skyline Villa - Residential Turnkey"
              className="w-full bg-[#090D16] border border-white/10 rounded-2xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Plot Width (ft)</label>
            <input
              type="number"
              min={0}
              value={plotWidth === 0 ? '' : plotWidth}
              placeholder="0"
              onChange={(e) => setPlotWidth(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
              className="w-full h-[38px] bg-[#090D16] border border-white/10 rounded-2xl px-3 text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Plot Length (ft)</label>
            <input
              type="number"
              min={0}
              value={plotLength === 0 ? '' : plotLength}
              placeholder="0"
              onChange={(e) => setPlotLength(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
              className="w-full h-[38px] bg-[#090D16] border border-white/10 rounded-2xl px-3 text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">
              {useGovtNorms ? 'Total Floors (Govt)' : 'Total Floors (incl. G)'}
            </label>
            <input
              type="number"
              min={0}
              step={1}
              disabled={useGovtNorms}
              value={useGovtNorms ? activeFloors : floors === 0 ? '' : floors}
              placeholder="0"
              onChange={(e) => setFloors(e.target.value === '' ? 0 : Math.max(0, Math.floor(Number(e.target.value))))}
              className="w-full h-[38px] bg-[#090D16] border border-white/10 rounded-2xl px-3 text-white font-mono focus:outline-none focus:border-cyan-400 disabled:opacity-65"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">
              {useGovtNorms ? 'Footprint / Floor' : 'Area / Floor (sq.ft)'}
            </label>
            <input
              type="number"
              min={0}
              disabled={useGovtNorms}
              value={useGovtNorms ? (activePerFloorSqFt === 0 ? '' : activePerFloorSqFt) : builtUpPerFloor === 0 ? '' : builtUpPerFloor}
              placeholder="0"
              onChange={(e) => setBuiltUpPerFloor(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
              className="w-full h-[38px] bg-[#090D16] border border-white/10 rounded-2xl px-3 text-white font-mono focus:outline-none focus:border-cyan-400 disabled:opacity-65"
            />
            {!useGovtNorms && plotAreaSqFt > 0 && builtUpPerFloor === 0 && (
              <button
                type="button"
                onClick={() => setBuiltUpPerFloor(plotAreaSqFt)}
                className="mt-1 text-[10px] font-mono text-cyan-400 underline cursor-pointer"
              >
                Use plot area ({plotAreaSqFt.toLocaleString('en-IN')})
              </button>
            )}
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Finishes Quality</label>
            <div className="relative flex items-center">
              <select
                value={finishQuality}
                onChange={(e) => setFinishQuality(e.target.value as any)}
                className="appearance-none w-full py-[10px] pl-3 pr-8 bg-[#090D16] border border-white/10 rounded-2xl text-xs leading-4 text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
              >
                <option value="Standard">Standard · ₹{tierEstimateRate('Standard').toLocaleString('en-IN')}</option>
                <option value="Premium">Premium · ₹{tierEstimateRate('Premium').toLocaleString('en-IN')}</option>
                <option value="Luxury">Luxury · ₹{tierEstimateRate('Luxury').toLocaleString('en-IN')}</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            </div>
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Builder Margin (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={contractorMarginPct === 0 ? '' : contractorMarginPct}
              placeholder="0"
              onChange={(e) =>
                setContractorMarginPct(e.target.value === '' ? 0 : Math.min(100, Math.max(0, Number(e.target.value))))
              }
              className="w-full h-[38px] bg-[#090D16] border border-white/10 rounded-2xl px-3 text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-3 border-t border-white/5 mt-2">
          <div className="flex items-center gap-4">
            <span>Plot Area: <strong className="text-white font-mono">{plotAreaSqFt} sq.ft ({plotAreaSqYds} Sq.Yds)</strong></span>
            <span>•</span>
            <span>Total Built-up: <strong className="text-cyan-400 font-mono font-bold">{totalBuiltUpArea.toLocaleString()} sq.ft</strong></span>
          </div>
          <span className="text-emerald-400 font-mono font-semibold">
            Estimated Unit Rate: ₹{ratePerSqFt.toLocaleString()} / sq.ft (All-Inclusive)
          </span>
        </div>
      </div>

      {/* Bill of Quantities Table - Rounded-3xl */}
      <div className="bg-[#0E1424] rounded-3xl border border-white/5 overflow-hidden">
        <div className="p-4 border-b border-white/5 bg-[#090D16] flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Itemized Quantity Takeoff & Material Specifications</h3>
          <span className="text-xs text-slate-400 font-mono">IS 456 Structural Norms</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/5 bg-[#070B14] text-slate-400 font-semibold">
                <th className="p-4">BOQ Line Item Description</th>
                <th className="p-4">Category</th>
                <th className="p-4 text-right font-mono">Quantity</th>
                <th className="p-4">Unit</th>
                <th className="p-4 text-right font-mono">Standard Rate (₹)</th>
                <th className="p-4 text-right font-mono text-cyan-300">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-medium">
              {boqItems.map((item, idx) => {
                const isLabour = idx === boqItems.length - 1;
                return (
                  <tr key={item.cat} className={`hover:bg-white/[0.02] ${isLabour ? 'bg-[#090D16]' : ''}`}>
                    <td className={`p-4 font-bold ${isLabour ? 'text-cyan-300' : 'text-white'}`}>{item.desc}</td>
                    <td className="p-4 text-slate-400">{item.cat}</td>
                    <td className="p-4 text-right font-mono text-slate-200">{item.qtyText}</td>
                    <td className="p-4 text-slate-400">{item.unit}</td>
                    <td className="p-4 text-right font-mono text-slate-300">₹{item.rateText}</td>
                    <td className={`p-4 text-right font-mono font-bold ${isLabour ? 'text-cyan-300' : 'text-white'}`}>
                      ₹{item.amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals & Quotation Summary - Solid Surface, No Gradient */}
        <div className="p-6 bg-[#090D16] border-t border-white/5 space-y-2.5 text-xs">
          <div className="flex justify-between text-slate-300">
            <span>Direct Materials & Supplies:</span>
            <span className="font-mono font-bold">₹{totalMaterialCost.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Direct Site Labour & Shuttering:</span>
            <span className="font-mono font-bold">₹{labourCost.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Subtotal Direct Construction Cost:</span>
            <span className="font-mono font-bold text-white">₹{directCivilCost.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-cyan-400">
            <span>Builder Overhead & Margin ({contractorMarginPct}%):</span>
            <span className="font-mono font-bold">+₹{contractorMargin.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-base font-extrabold text-white pt-3 border-t border-white/5">
            <span className="text-white">Grand Quotation Total:</span>
            <span className="font-mono text-cyan-300 text-lg font-bold">₹{grandQuotationTotal.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* Saved BOQ Proposals & Quotations (Persisted in fieldOpsStore) */}
      <div className="bg-[#0E1424] rounded-3xl border border-white/5 overflow-hidden">
        <div className="p-4 border-b border-white/5 bg-[#090D16] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Saved Client Quotes &amp; BOQ Proposals</h3>
            <p className="text-xs text-slate-400">
              Reopen, duplicate, delete, or promote any saved quote straight into Projects.
            </p>
          </div>
          <span className="text-xs text-cyan-300 font-mono">{savedProposals.length} Saved</span>
        </div>

        {savedProposals.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No saved estimates yet. Enter dimensions above and click <strong>Save Estimate</strong>.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {savedProposals.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-cyan-400">{p.refCode}</span>
                    <span className="font-bold text-white">{p.projectName}</span>
                    {p.linkedProjectId && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Linked · {p.linkedProjectId}
                      </span>
                    )}
                  </div>
                  <div className="text-slate-400">
                    {p.clientName} · {p.totalBuiltUpArea.toLocaleString()} sq.ft · {p.finishQuality} · Saved {p.savedAt}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-white mr-1">
                    ₹{p.grandTotal.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleReopenProposal(p)}
                    title="Reopen in estimator"
                    className="px-2.5 py-1.5 rounded-lg bg-[#090D16] hover:bg-slate-800 border border-white/10 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dup = fieldOpsActions.duplicateBOQProposal(p.id);
                      if (dup) showNotice(`Duplicated as ${dup.refCode}`);
                    }}
                    title="Duplicate quote"
                    className="px-2.5 py-1.5 rounded-lg bg-[#090D16] hover:bg-slate-800 border border-white/10 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                  {onCreateProject && !p.linkedProjectId && (
                    <button
                      type="button"
                      onClick={() => handlePromoteToProject(p)}
                      className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FolderPlus className="w-3 h-3" />
                      <span>Create Project</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      fieldOpsActions.deleteBOQProposal(p.id);
                      showNotice(`Deleted ${p.refCode}`);
                    }}
                    aria-label={`Delete ${p.refCode}`}
                    className="p-1.5 rounded-lg bg-[#090D16] hover:bg-rose-500/20 border border-white/10 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* PDF Export Modal (portaled above Sidebar stacking context) */}
      {showPdfModal &&
        typeof document !== 'undefined' &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="boq-pdf-title"
          onClick={() => setShowPdfModal(false)}
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#090D16] border border-white/10 rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-center border-b border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-cyan-400" />
                <h3 id="boq-pdf-title" className="text-base font-bold text-white">Export Client Quotation PDF</h3>
              </div>
              <button
                onClick={() => setShowPdfModal(false)}
                aria-label="Close export PDF modal"
                className="p-1.5 rounded-full bg-slate-900 border border-white/10 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Generate a formal client quotation with your company letterhead, IS 456 quantities, unit rates, and terms.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Client Name</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Srikanth Varma"
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Project / Proposal Name</label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Skyline Villa - Residential Turnkey"
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="p-3 rounded-2xl bg-[#0E1424] border border-white/5 text-[11px] text-slate-300 space-y-1">
                <div className="flex justify-between font-mono">
                  <span>Built-up Area:</span>
                  <span className="text-white font-bold">{totalBuiltUpArea.toLocaleString()} sq.ft</span>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Grand Total:</span>
                  <span className="text-cyan-400 font-bold">₹{grandQuotationTotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Rate / Sq.Ft:</span>
                  <span className="text-emerald-400 font-bold">₹{ratePerSqFt.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-white/5 text-xs">
              <button
                onClick={() => setShowPdfModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/10 text-slate-300 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handlePrintPdf}
                className="px-4 py-2 rounded-xl bg-[#12192B] hover:bg-[#1a253e] border border-slate-700 text-slate-200 hover:text-white transition flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                onClick={handleDownloadPdf}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 font-bold text-slate-950 transition flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF (.pdf)</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
