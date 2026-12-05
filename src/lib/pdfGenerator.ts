import { jsPDF } from 'jspdf';
import { IssueReport } from '../types';

export function downloadComplaintPdf(report: IssueReport, language: 'en' | 'sw' = 'en') {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const textToPrint = language === 'sw' ? report.complaintTextSw : report.complaintTextEn;

  // Header Banner
  doc.setFillColor(15, 118, 110); // #0F766E Primary Teal
  doc.rect(0, 0, 210, 24, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('FIXMYCOUNTRY KENYA – CIVIC REPORTING PLATFORM', 14, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Official Public Infrastructure & Service Complaint Document', 14, 18);

  // Reference Code Badge
  doc.setFillColor(241, 245, 249);
  doc.rect(14, 28, 182, 14, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, 28, 182, 14, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`REFERENCE NUMBER: ${report.referenceNumber}`, 18, 37);
  
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(`DATE GENERATED: ${new Date().toLocaleDateString('en-GB')}`, 140, 37);

  // Metadata Table Box
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, 46, 182, 42, 'S');

  // Labels
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.setFontSize(9);
  
  doc.text('CATEGORY:', 18, 53);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(report.category, 50, 53);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text('URGENCY:', 120, 53);
  doc.setFont('helvetica', 'bold');
  if (report.urgency === 'Critical') doc.setTextColor(239, 68, 68);
  else if (report.urgency === 'High') doc.setTextColor(245, 158, 11);
  else doc.setTextColor(37, 99, 235);
  doc.text(report.urgency.toUpperCase(), 150, 53);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text('LOCATION:', 18, 61);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(`${report.location.town}, ${report.location.ward} Ward, ${report.location.county} County`, 50, 61);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text('GPS COORDS:', 18, 69);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(`${report.location?.latitude || 0}, ${report.location?.longitude || 0}`, 50, 69);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text('AUTHORITY:', 18, 77);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(`${report.authority?.name || 'Local Authority'} (${report.authority?.email || 'N/A'})`, 50, 77);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text('REPORTER:', 18, 84);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(report.reporter?.isAnonymous ? 'Anonymous Citizen' : `${report.reporter?.name || 'Citizen'} (@${report.reporter?.username || 'user'})`, 50, 84);

  // Formal Letter Text Body
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(language === 'sw' ? 'MANDIKO YA LALAMIKO RASMI' : 'FORMAL COMPLAINT LETTER TEXT', 14, 96);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);

  const splitLines = doc.splitTextToSize(textToPrint, 182);
  doc.text(splitLines, 14, 103);

  // Footer / Verification Stamp Box
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFillColor(248, 250, 252);
  doc.rect(14, pageHeight - 35, 182, 22, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, pageHeight - 35, 182, 22, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.setFontSize(9);
  doc.text('VERIFIED BY FIXMYCOUNTRY CIVIC DISPATCH', 18, pageHeight - 27);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(7.5);
  doc.text('This document is electronically generated and digitally logged in the FixMyCountry Public Transparency Registry.', 18, pageHeight - 22);
  doc.text(`Track status online at https://fixmycountry.co.ke/report/${report.referenceNumber}`, 18, pageHeight - 17);

  // Save PDF file
  doc.save(`FixMyCountry_Complaint_${report.referenceNumber}.pdf`);
}
