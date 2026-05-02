import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { db } from "./db";
import { dateBR } from "./format";

interface ReportOptions {
  title: string;
  subtitle?: string;
  filename: string;
  columns: string[];
  data: any[][];
}

async function fetchImageAsBase64(url: string): Promise<string> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.error("Erro ao carregar imagem para o PDF:", e);
    return "";
  }
}

export async function generatePDF({ title, subtitle, filename, columns, data }: ReportOptions) {
  return generateMultiSectionPDF({
    title, subtitle, filename, 
    sections: [{ title: "", columns, data }]
  });
}

interface MultiSectionReportOptions {
  title: string;
  subtitle?: string;
  filename: string;
  sections: {
    title?: string;
    columns: string[];
    data: any[][];
  }[];
}

export async function generateMultiSectionPDF({ title, subtitle, filename, sections }: MultiSectionReportOptions) {
  const config = await db.config.get("settings");
  const doc = new jsPDF();
  const pageHeight = doc.internal.pageSize.height;
  const pageWidth = doc.internal.pageSize.width;

  // Header 
  let currentY = 15;
  
  // Logo Logic
  let logoData = config?.companyLogo;
  if (!logoData) {
    logoData = await fetchImageAsBase64("/logo.png");
  }

  if (logoData) {
     try {
       const imgProps = doc.getImageProperties(logoData);
       let targetHeight = 18;
       let targetWidth = targetHeight * (imgProps.width / imgProps.height);
       
       if (targetWidth > 60) {
           targetWidth = 60;
           targetHeight = targetWidth / (imgProps.width / imgProps.height);
       }
       
       doc.addImage(logoData, "PNG", 15, 10, targetWidth, targetHeight);
       currentY = 10 + targetHeight + 10;
     } catch (e) {
       console.error("Erro ao adicionar logo ao PDF", e);
       currentY = 30;
     }
  } else {
    currentY = 30;
  }

  // Ensure minimum header space
  currentY = Math.max(currentY, 35);

  // Company Name and Info (Top Right)
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(100);
  const companyName = config?.companyName || "SISTEMA PRECIFICA";
  doc.text(companyName.toUpperCase(), pageWidth - 15, 18, { align: "right" });

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(150);
  doc.text(`Gerado em: ${dateBR(Date.now())} às ${new Date().toLocaleTimeString()}`, pageWidth - 15, 23, { align: "right" });

  // Decorative Line
  doc.setDrawColor(220);
  doc.setLineWidth(0.5);
  doc.line(15, currentY - 5, pageWidth - 15, currentY - 5);

  // Report Main Title
  doc.setFontSize(22);
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.text(title.toUpperCase(), 15, currentY + 5);
  
  if (subtitle) {
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80);
    doc.text(subtitle, 15, currentY + 12);
    currentY += 20;
  } else {
    currentY += 15;
  }
  
  currentY += 5;

  // Tables
  sections.forEach((section, index) => {
    if (section.title) {
      doc.setFontSize(14);
      doc.setTextColor(50);
      doc.setFont("helvetica", "bold");
      doc.text(section.title, 15, currentY + 5);
      currentY += 10;
    }

    autoTable(doc, {
      startY: currentY,
      head: [section.columns],
      body: section.data,
      theme: "striped",
      headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9, halign: "left", cellPadding: 3 },
      margin: { left: 15, right: 15 },
      didDrawPage: (data) => {
          // Footer
          doc.setFontSize(8);
          doc.setTextColor(150);
          doc.setFont("helvetica", "italic");
          const footerText = "Relatório gerado automaticamente pelo Sistema Precifica - Gestão Inteligente de Produção e Vendas";
          const textWidth = doc.getTextWidth(footerText);
          doc.text(footerText, (pageWidth - textWidth) / 2, pageHeight - 10);
          
          // Page Number
          doc.text(`Página ${data.pageNumber}`, pageWidth - 25, pageHeight - 10);
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;
  });

  doc.save(`${filename}.pdf`);
}
