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

export async function generatePDF({ title, subtitle, filename, columns, data }: ReportOptions) {
  const config = await db.config.get("settings");
  const doc = new jsPDF();
  const pageHeight = doc.internal.pageSize.height;
  const pageWidth = doc.internal.pageSize.width;

  // Header 
  let currentY = 15;
  let titleX = 50; // default start if no image or standard image

  if (config?.companyLogo) {
     try {
       // get optimal aspect ratio
       const imgProps = doc.getImageProperties(config.companyLogo);
       let targetHeight = 20;
       let targetWidth = targetHeight * (imgProps.width / imgProps.height);
       
       // Limit max width so it doesn't push the title off-page
       if (targetWidth > 55) {
           targetWidth = 55;
           targetHeight = targetWidth / (imgProps.width / imgProps.height);
       }
       
       doc.addImage(config.companyLogo, "PNG", 15, 10, targetWidth, targetHeight);
       titleX = 15 + targetWidth + 5;
       currentY = 35; // keep border Y steady
     } catch (e) {
       console.error("Erro ao adicionar logo ao PDF", e);
     }
  }

  // Company Name
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  const companyName = config?.companyName || "Sistema Precifica";
  doc.text(companyName, titleX, 18);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100);
  doc.text(`Gerado em: ${dateBR(Date.now())} às ${new Date().toLocaleTimeString()}`, titleX, 24);

  // Line
  doc.setDrawColor(200);
  doc.line(15, currentY - 2, pageWidth - 15, currentY - 2);

  // Title
  doc.setFontSize(18);
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.text(title.toUpperCase(), 15, currentY + 10);
  
  if (subtitle) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80);
    doc.text(subtitle, 15, currentY + 16);
    currentY += 10;
  }
  
  currentY += 15;

  // Table
  autoTable(doc, {
    startY: currentY,
    head: [columns],
    body: data,
    theme: "striped",
    headStyles: { fillColor: [41, 128, 185], textColor: 255 },
    styles: { fontSize: 9, halign: "left" },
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
        const pageCount = doc.getNumberOfPages();
        doc.text(`Página ${data.pageNumber}`, pageWidth - 25, pageHeight - 10);
    }
  });

  doc.save(`${filename}.pdf`);
}
