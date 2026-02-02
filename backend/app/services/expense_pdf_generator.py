"""
Générateur de PDF pour les notes de frais - Style AECS.
"""

import os
from datetime import date
from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER
from PIL import Image as PILImage
from PyPDF2 import PdfReader, PdfWriter

# Couleur principale BDE - RGB(39, 49, 119)
BDE_BLUE = colors.Color(39/255, 49/255, 119/255)

# Infos légales AECS
AECS_INFO = {
    "name": "Association des Eleves de CentraleSupelec",
    "type": "Association de loi 1901",
    "address": "3 rue Joliot-Curie",
    "city": "91190 Gif-sur-Yvette",
    "siret": "829 600 097 00010",
}

STATUS_LABELS = {
    "pending": "En attente",
    "validated": "Validée",
    "reimbursed": "Remboursée",
    "rejected": "Rejetée",
}


class ExpenseReportPDFGenerator:
    """Genere des notes de frais PDF style AECS."""
    
    def __init__(self):
        self.styles = getSampleStyleSheet()
        self._setup_styles()
        # Chemin vers le logo PNG
        self.logo_path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
            'bde_bleu.png'
        )
    
    def _setup_styles(self):
        """Configure les styles personnalises."""
        # Titre
        self.styles.add(ParagraphStyle(
            name='ExpenseTitle',
            parent=self.styles['Heading1'],
            fontSize=24,
            textColor=BDE_BLUE,
            fontName='Helvetica-Bold',
            alignment=TA_CENTER,
            spaceAfter=20,
        ))
        
        # Sous-titre
        self.styles.add(ParagraphStyle(
            name='ExpenseSubtitle',
            parent=self.styles['Normal'],
            fontSize=12,
            textColor=BDE_BLUE,
            fontName='Helvetica-Bold',
            spaceBefore=10,
            spaceAfter=10,
        ))
        
        # Normal
        self.styles.add(ParagraphStyle(
            name='ExpenseNormal',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#333333'),
            leading=14,
        ))
        
        # Bold
        self.styles.add(ParagraphStyle(
            name='ExpenseBold',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#1a1a1a'),
            fontName='Helvetica-Bold',
        ))
        
        # Small
        self.styles.add(ParagraphStyle(
            name='ExpenseSmall',
            parent=self.styles['Normal'],
            fontSize=8,
            textColor=colors.HexColor('#666666'),
            leading=10,
        ))
    
    def generate(self, data: dict, output_path: str = None) -> bytes:
        """Genere le PDF de la note de frais avec justificatifs."""
        buffer = BytesIO()
        
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=1.5*cm,
            leftMargin=1.5*cm,
            topMargin=1.5*cm,
            bottomMargin=1.5*cm,
        )
        
        story = []
        
        # En-tete
        story.extend(self._build_header(data))
        
        # Titre
        story.append(Spacer(1, 0.5*cm))
        story.append(Paragraph("NOTE DE FRAIS", self.styles['ExpenseTitle']))
        
        # Numero et statut
        status = STATUS_LABELS.get(data.get('status', 'pending'), 'En attente')
        story.append(Paragraph(
            f"N° <b>{data['number']}</b> - Statut: <b>{status}</b>",
            self.styles['ExpenseSubtitle']
        ))
        
        # Infos demandeur
        story.extend(self._build_requester_info(data))
        
        # Tableau des dépenses
        story.extend(self._build_expenses_table(data))
        
        # Total
        story.extend(self._build_total(data))
        
        # Infos bancaires pour remboursement
        story.extend(self._build_bank_info(data))
        
        # Signatures
        story.extend(self._build_signatures(data))
        
        # Justificatifs intégrés
        story.extend(self._build_justificatifs_section(data))
        
        doc.build(story)
        
        pdf_bytes = buffer.getvalue()
        buffer.close()
        
        if output_path:
            output_dir = os.path.dirname(output_path)
            if output_dir:
                os.makedirs(output_dir, exist_ok=True)
            with open(output_path, 'wb') as f:
                f.write(pdf_bytes)
        
        return pdf_bytes
    
    def _build_header(self, data: dict) -> list:
        """Construit l'en-tete avec logo et infos association."""
        elements = []
        
        # Logo + texte
        logo_with_text = None
        if os.path.exists(self.logo_path):
            try:
                logo_img = Image(self.logo_path, width=2.2*cm, height=2.2*cm, kind='proportional')
                
                asso_text = Paragraph(
                    "<b>Association des<br/>Eleves de<br/>CentraleSupelec</b>",
                    ParagraphStyle(
                        'AssoText',
                        parent=self.styles['Normal'],
                        fontSize=9,
                        textColor=BDE_BLUE,
                        fontName='Helvetica-Bold',
                        leading=11,
                    )
                )
                
                logo_table = Table([[logo_img, asso_text]], colWidths=[2.5*cm, 3.5*cm])
                logo_table.setStyle(TableStyle([
                    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                    ('ALIGN', (0, 0), (0, 0), 'LEFT'),
                    ('LEFTPADDING', (1, 0), (1, 0), 8),
                ]))
                logo_with_text = logo_table
            except Exception as e:
                print(f"Erreur chargement logo: {e}")
        
        if logo_with_text is None:
            logo_with_text = Paragraph(
                "<b>Association des Eleves de CentraleSupelec</b>",
                self.styles['ExpenseBold']
            )
        
        # Date soumission
        date_submitted = data.get('date_submitted')
        if isinstance(date_submitted, str):
            date_submitted = date.fromisoformat(date_submitted)
        date_str = date_submitted.strftime("%d/%m/%Y") if date_submitted else ""
        
        date_box = Paragraph(f"Date: <b>{date_str}</b>", self.styles['ExpenseNormal'])
        
        header_data = [[logo_with_text, "", date_box]]
        header_table = Table(header_data, colWidths=[7*cm, 6*cm, 4*cm])
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('ALIGN', (-1, 0), (-1, 0), 'RIGHT'),
        ]))
        
        elements.append(header_table)
        
        return elements
    
    def _build_requester_info(self, data: dict) -> list:
        """Construit la section infos demandeur."""
        elements = []
        
        elements.append(Spacer(1, 0.5*cm))
        elements.append(Paragraph("DEMANDEUR", self.styles['ExpenseSubtitle']))
        
        requester_name = data.get('requester_name', '')
        requester_email = data.get('requester_email', '')
        
        info_text = f"<b>{requester_name}</b>"
        if requester_email:
            info_text += f"<br/>{requester_email}"
        
        # Créer une boîte pour le demandeur
        requester_content = [[Paragraph(info_text, ParagraphStyle(
            name='RequesterBox',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.white,
        ))]]
        
        requester_table = Table(requester_content, colWidths=[8*cm])
        requester_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), BDE_BLUE),
            ('TEXTCOLOR', (0, 0), (-1, -1), colors.white),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ]))
        
        elements.append(requester_table)
        elements.append(Spacer(1, 0.5*cm))
        
        return elements
    
    def _build_expenses_table(self, data: dict) -> list:
        """Construit le tableau des dépenses."""
        elements = []
        
        elements.append(Paragraph("DÉTAIL DES DÉPENSES", self.styles['ExpenseSubtitle']))
        
        # En-tête
        header_style = ParagraphStyle(
            name='TableHeader',
            parent=self.styles['Normal'],
            fontSize=9,
            textColor=colors.white,
            fontName='Helvetica-Bold',
            alignment=TA_CENTER,
        )
        
        table_data = [[
            Paragraph("Date", header_style),
            Paragraph("Description", header_style),
            Paragraph("Catégorie", header_style),
            Paragraph("Montant", header_style),
            Paragraph("Justificatif", header_style),
        ]]
        
        cell_style = ParagraphStyle(
            name='TableCell',
            parent=self.styles['Normal'],
            fontSize=9,
            textColor=colors.HexColor('#333333'),
        )
        
        right_style = ParagraphStyle(
            name='TableCellRight',
            parent=cell_style,
            alignment=TA_RIGHT,
        )
        
        center_style = ParagraphStyle(
            name='TableCellCenter',
            parent=cell_style,
            alignment=TA_CENTER,
        )
        
        for expense in data.get('expenses', []):
            exp_date = expense.get('date', '')
            if isinstance(exp_date, str) and exp_date:
                try:
                    exp_date = date.fromisoformat(exp_date).strftime("%d/%m/%Y")
                except:
                    pass
            elif hasattr(exp_date, 'strftime'):
                exp_date = exp_date.strftime("%d/%m/%Y")
            
            has_justif = "✓" if expense.get('justificatif_filename') else "—"
            
            table_data.append([
                Paragraph(str(exp_date), center_style),
                Paragraph(expense.get('description') or '', cell_style),
                Paragraph(expense.get('category') or '—', center_style),
                Paragraph(f"{expense.get('amount', 0):.2f} €", right_style),
                Paragraph(has_justif, center_style),
            ])
        
        expenses_table = Table(table_data, colWidths=[2.5*cm, 7*cm, 3*cm, 2.5*cm, 2*cm])
        expenses_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), BDE_BLUE),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('TOPPADDING', (0, 1), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
            ('BOX', (0, 0), (-1, -1), 1, BDE_BLUE),
            ('LINEBEFORE', (1, 0), (1, -1), 1, BDE_BLUE),
            ('LINEBEFORE', (2, 0), (2, -1), 1, BDE_BLUE),
            ('LINEBEFORE', (3, 0), (3, -1), 1, BDE_BLUE),
            ('LINEBEFORE', (4, 0), (4, -1), 1, BDE_BLUE),
            ('LINEBELOW', (0, 0), (-1, 0), 1, BDE_BLUE),
            ('LINEBELOW', (0, 1), (-1, -2), 0.5, colors.HexColor('#cccccc')),
        ]))
        
        elements.append(expenses_table)
        elements.append(Spacer(1, 0.5*cm))
        
        return elements
    
    def _build_total(self, data: dict) -> list:
        """Construit la section total."""
        elements = []
        
        total = data.get('total', 0)
        
        total_data = [[
            Paragraph("TOTAL À REMBOURSER", ParagraphStyle(
                'TotalLabel',
                parent=self.styles['Normal'],
                fontSize=11,
                textColor=colors.white,
                fontName='Helvetica-Bold',
            )),
            Paragraph(f"{total:.2f} €", ParagraphStyle(
                'TotalValue',
                parent=self.styles['Normal'],
                fontSize=12,
                textColor=colors.white,
                fontName='Helvetica-Bold',
                alignment=TA_RIGHT,
            ))
        ]]
        
        total_table = Table(total_data, colWidths=[10*cm, 4*cm])
        total_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), BDE_BLUE),
            ('TOPPADDING', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
            ('LEFTPADDING', (0, 0), (-1, -1), 15),
            ('RIGHTPADDING', (0, 0), (-1, -1), 15),
        ]))
        
        # Aligner à droite
        container = Table([[Spacer(1, 1), total_table]], colWidths=[3*cm, 14*cm])
        container.setStyle(TableStyle([
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ]))
        
        elements.append(container)
        elements.append(Spacer(1, 0.5*cm))
        
        return elements
    
    def _build_bank_info(self, data: dict) -> list:
        """Construit la section infos bancaires pour remboursement."""
        elements = []
        
        requester_iban = data.get('requester_iban')
        requester_bic = data.get('requester_bic')
        
        if requester_iban:
            elements.append(Paragraph(
                "COORDONNÉES BANCAIRES POUR REMBOURSEMENT",
                self.styles['ExpenseSubtitle']
            ))
            
            bank_text = f"<b>IBAN:</b> {requester_iban}"
            if requester_bic:
                bank_text += f"<br/><b>BIC:</b> {requester_bic}"
            
            elements.append(Paragraph(bank_text, self.styles['ExpenseNormal']))
            elements.append(Spacer(1, 0.5*cm))
        
        return elements
    
    def _build_signatures(self, data: dict) -> list:
        """Construit la section signatures."""
        elements = []
        
        date_submitted = data.get('date_submitted')
        if isinstance(date_submitted, str):
            date_submitted = date.fromisoformat(date_submitted)
        date_str = date_submitted.strftime("%d/%m/%Y") if date_submitted else ""
        
        sig_data = [
            [
                Paragraph("<b>Signature du demandeur</b>", self.styles['ExpenseSmall']),
                Paragraph("<b>Validation trésorerie</b>", self.styles['ExpenseSmall']),
            ],
            [
                Paragraph(f"Date: {date_str}", self.styles['ExpenseSmall']),
                Paragraph("Date: _______________", self.styles['ExpenseSmall']),
            ],
            [
                Spacer(1, 2*cm),
                Spacer(1, 2*cm),
            ],
        ]
        
        sig_table = Table(sig_data, colWidths=[8.5*cm, 8.5*cm])
        sig_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ('BOX', (0, 0), (0, -1), 0.5, colors.HexColor('#cccccc')),
            ('BOX', (1, 0), (1, -1), 0.5, colors.HexColor('#cccccc')),
        ]))
        
        elements.append(Spacer(1, 1*cm))
        elements.append(sig_table)
        
        return elements
    
    def _build_justificatifs_section(self, data: dict) -> list:
        """Ajoute les justificatifs à la fin du PDF."""
        elements = []
        
        # Collecter tous les justificatifs (supporte bytes ou path)
        justificatifs = []
        for i, expense in enumerate(data.get('expenses', [])):
            # Priorite aux bytes en memoire
            justif_bytes = expense.get('justificatif_bytes')
            justif_filename = expense.get('justificatif_filename')
            justif_path = expense.get('justificatif_path')
            
            if justif_bytes and justif_filename:
                justificatifs.append({
                    'bytes': justif_bytes,
                    'filename': justif_filename,
                    'description': expense.get('description', f'Depense {i+1}'),
                    'amount': expense.get('amount', 0),
                })
            elif justif_path and os.path.exists(justif_path):
                # Fallback sur le fichier local
                justificatifs.append({
                    'path': justif_path,
                    'filename': os.path.basename(justif_path),
                    'description': expense.get('description', f'Depense {i+1}'),
                    'amount': expense.get('amount', 0),
                })
        
        if not justificatifs:
            return elements
        
        # Page de titre pour les justificatifs
        elements.append(PageBreak())
        elements.append(Paragraph("JUSTIFICATIFS", self.styles['ExpenseTitle']))
        elements.append(Spacer(1, 0.5*cm))
        elements.append(Paragraph(
            f"Cette section contient {len(justificatifs)} justificatif(s) attache(s).",
            self.styles['ExpenseNormal']
        ))
        elements.append(Spacer(1, 1*cm))
        
        # Ajouter chaque justificatif
        for i, justif in enumerate(justificatifs):
            # En-tete du justificatif
            elements.append(Paragraph(
                f"<b>Justificatif {i+1}:</b> {justif['description']} - {justif['amount']:.2f} EUR",
                self.styles['ExpenseSubtitle']
            ))
            elements.append(Spacer(1, 0.3*cm))
            
            # Determiner le type de fichier
            filename = justif.get('filename', '')
            ext = os.path.splitext(filename)[1].lower()
            
            try:
                if ext in ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp']:
                    # C'est une image - l'integrer directement
                    if 'bytes' in justif:
                        img = self._add_image_from_bytes(justif['bytes'], filename)
                    else:
                        img = self._add_image_to_story(justif['path'])
                    
                    if img:
                        elements.append(img)
                        elements.append(Spacer(1, 0.5*cm))
                elif ext == '.pdf':
                    # C'est un PDF - ajouter une note
                    elements.append(Paragraph(
                        f"<i>Document PDF joint: {filename}</i>",
                        self.styles['ExpenseSmall']
                    ))
                    elements.append(Spacer(1, 0.5*cm))
                else:
                    # Autre type de fichier
                    elements.append(Paragraph(
                        f"<i>Fichier joint: {filename}</i>",
                        self.styles['ExpenseSmall']
                    ))
                    elements.append(Spacer(1, 0.5*cm))
            except Exception as e:
                print(f"Erreur ajout justificatif {filename}: {e}")
                elements.append(Paragraph(
                    f"<i>Erreur chargement du justificatif</i>",
                    self.styles['ExpenseSmall']
                ))
            
            # Separateur si ce n'est pas le dernier
            if i < len(justificatifs) - 1:
                elements.append(Spacer(1, 0.5*cm))
        
        return elements
    
    def _add_image_from_bytes(self, img_bytes: bytes, filename: str) -> Image:
        """Ajoute une image depuis des bytes en memoire."""
        try:
            # Ouvrir avec PIL depuis les bytes
            img_buffer = BytesIO(img_bytes)
            with PILImage.open(img_buffer) as pil_img:
                img_width, img_height = pil_img.size
                # Convertir en RGB si necessaire (pour RGBA ou P mode)
                if pil_img.mode in ('RGBA', 'P'):
                    pil_img = pil_img.convert('RGB')
                # Sauvegarder dans un nouveau buffer pour ReportLab
                output_buffer = BytesIO()
                pil_img.save(output_buffer, format='JPEG', quality=85)
                output_buffer.seek(0)
            
            # Dimensions max en cm
            max_width = 16 * cm
            max_height = 20 * cm
            
            # Calculer le ratio pour tenir dans la page
            width_ratio = max_width / img_width
            height_ratio = max_height / img_height
            ratio = min(width_ratio, height_ratio, 1.0)  # Ne pas agrandir
            
            final_width = img_width * ratio
            final_height = img_height * ratio
            
            # Creer l'image ReportLab depuis le buffer
            img = Image(output_buffer, width=final_width, height=final_height)
            return img
        except Exception as e:
            print(f"Erreur chargement image bytes {filename}: {e}")
            return None
    
    def _add_image_to_story(self, filepath: str) -> Image:
        """Redimensionne et ajoute une image au PDF depuis un fichier local."""
        try:
            # Ouvrir avec PIL pour obtenir les dimensions
            with PILImage.open(filepath) as pil_img:
                img_width, img_height = pil_img.size
            
            # Dimensions max en cm
            max_width = 16 * cm
            max_height = 20 * cm
            
            # Calculer le ratio pour tenir dans la page
            width_ratio = max_width / img_width
            height_ratio = max_height / img_height
            ratio = min(width_ratio, height_ratio, 1.0)  # Ne pas agrandir
            
            final_width = img_width * ratio
            final_height = img_height * ratio
            
            # Creer l'image ReportLab
            img = Image(filepath, width=final_width, height=final_height)
            return img
        except Exception as e:
            print(f"Erreur chargement image {filepath}: {e}")
            return None