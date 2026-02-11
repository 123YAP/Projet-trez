"""
Générateur de PDF pour les factures - Design modernisé AECS.
"""

import os
import base64
from datetime import date
from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm, mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER
from reportlab.graphics import renderPDF
from svglib.svglib import svg2rlg

# Couleur principale BDE - RGB(39, 49, 119)
BDE_BLUE = colors.Color(39/255, 49/255, 119/255)
BDE_BLUE_LIGHT = colors.Color(58/255, 70/255, 153/255)

# RIB des différentes branches
BANK_ACCOUNTS = {
    "AECS": {
        "name": "AECS (Compte principal)",
        "iban": "FR76 3000 3022 5000 0372 9115 679",
        "bic": "SOGEFRPP"
    },
    "AECS LE RUSH": {
        "name": "AECS Le Rush",
        "iban": "FR76 3000 3022 5000 0372 9117 231",
        "bic": "SOGEFRPP"
    },
    "AECS STOCKS": {
        "name": "AECS Stocks",
        "iban": "FR76 3000 3022 5000 0372 9122 275",
        "bic": "SOGEFRPP"
    },
    "AECS CLUBS": {
        "name": "AECS Clubs",
        "iban": "FR76 3000 3022 5000 0372 9124 894",
        "bic": "SOGEFRPP"
    },
    "AECS ELFICS": {
        "name": "AECS Elfics",
        "iban": "FR76 3000 3022 5000 0372 9127 125",
        "bic": "SOGEFRPP"
    },
    "AECS TOUCAN DECHAINE": {
        "name": "AECS Toucan Dechaine",
        "iban": "FR76 3000 3022 5000 0372 9140 414",
        "bic": "SOGEFRPP"
    },
    "AECS OPTION 3A ACD": {
        "name": "AECS Option 3A ACD",
        "iban": "FR76 3000 3022 5000 0372 9157 874",
        "bic": "SOGEFRPP"
    },
    "AECS LA GUILDE": {
        "name": "AECS La Guilde",
        "iban": "FR76 3000 3022 5000 0372 9165 149",
        "bic": "SOGEFRPP"
    },
    "AECS CAPESE": {
        "name": "AECS Capese",
        "iban": "FR76 3000 3016 7000 0500 3548 209",
        "bic": "SOGEFRPP"
    },
}

# Infos légales AECS
AECS_INFO = {
    "name": "Association des Eleves de CentraleSupelec",
    "type": "Association de loi 1901",
    "address": "3 rue Joliot-Curie",
    "city": "91190 Gif-sur-Yvette",
    "siret": "829 600 097 00010",
    "tva_intra": "FR08 829600097",
}


class InvoicePDFGenerator:
    """Genere des factures PDF professionnelles style AECS."""
    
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
        # Titre FACTURE
        self.styles.add(ParagraphStyle(
            name='InvoiceTitle',
            parent=self.styles['Heading1'],
            fontSize=28,
            textColor=BDE_BLUE,
            fontName='Times-BoldItalic',
            alignment=TA_CENTER,
            spaceAfter=20,
        ))
        
        # Numero de facture
        self.styles.add(ParagraphStyle(
            name='InvoiceNumber',
            parent=self.styles['Normal'],
            fontSize=12,
            textColor=BDE_BLUE,
            fontName='Helvetica-Bold',
            spaceBefore=10,
            spaceAfter=20,
        ))
        
        # Normal
        self.styles.add(ParagraphStyle(
            name='InvoiceNormal',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#333333'),
            leading=14,
        ))
        
        # Bold
        self.styles.add(ParagraphStyle(
            name='InvoiceBold',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#1a1a1a'),
            fontName='Helvetica-Bold',
        ))
        
        # Small text
        self.styles.add(ParagraphStyle(
            name='InvoiceSmall',
            parent=self.styles['Normal'],
            fontSize=8,
            textColor=colors.HexColor('#666666'),
            leading=10,
        ))
        
        # Legal text
        self.styles.add(ParagraphStyle(
            name='LegalText',
            parent=self.styles['Normal'],
            fontSize=7,
            textColor=BDE_BLUE,
            leading=9,
        ))
    
    def generate(self, invoice_data: dict, output_path: str = None) -> bytes:
        """
        Genere le PDF de la facture.
        """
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
        
        # En-tete avec infos
        story.extend(self._build_header(invoice_data))
        
        # Titre FACTURE
        story.append(Spacer(1, 0.5*cm))
        story.append(Paragraph("<i>FACTURE</i>", self.styles['InvoiceTitle']))
        
        # Numero de facture
        story.append(Paragraph(f"Facture <b>{invoice_data['number']}</b>", self.styles['InvoiceNumber']))
        
        # Tableau des lignes
        story.extend(self._build_lines_table(invoice_data))
        
        # Totaux
        story.extend(self._build_totals(invoice_data))
        
        # Mentions legales et paiement
        story.extend(self._build_legal_section(invoice_data))
        
        # Signature
        story.extend(self._build_signature_section(invoice_data))
        
        doc.build(story)
        
        pdf_bytes = buffer.getvalue()
        buffer.close()
        
        # Sauvegarder si chemin fourni
        if output_path:
            output_dir = os.path.dirname(output_path)
            if output_dir:
                os.makedirs(output_dir, exist_ok=True)
            with open(output_path, 'wb') as f:
                f.write(pdf_bytes)
        
        return pdf_bytes
    
    def _build_header(self, data: dict) -> list:
        """Construit l'en-tete avec logo, texte association et infos client."""
        elements = []
        
        # Logo PNG + texte association
        logo_with_text = None
        if os.path.exists(self.logo_path):
            try:
                # Charger l'image PNG avec ratio préservé (logo est carré)
                logo_img = Image(self.logo_path, width=2.2*cm, height=2.2*cm, kind='proportional')
                
                # Texte de l'association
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
                
                # Tableau logo + texte côte à côte
                logo_table = Table([[logo_img, asso_text]], colWidths=[2.5*cm, 3.5*cm])
                logo_table.setStyle(TableStyle([
                    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                    ('ALIGN', (0, 0), (0, 0), 'LEFT'),
                    ('LEFTPADDING', (1, 0), (1, 0), 8),
                ]))
                logo_with_text = logo_table
            except Exception as e:
                print(f"Erreur chargement logo: {e}")
        
        # Si pas de logo, utiliser du texte seul
        if logo_with_text is None:
            logo_with_text = Paragraph(
                "<b>Association des Eleves de CentraleSupelec</b>",
                self.styles['InvoiceBold']
            )
        
        # Texte client
        client_name = data.get('client_name', '')
        client_address = data.get('client_address', '')
        if client_address:
            client_address = client_address.replace('\n', '<br/>')
        
        # Construire le header avec logo+texte à gauche et client à droite
        header_data = [
            [
                logo_with_text,
                "",
                self._create_client_box(client_name, client_address),
            ]
        ]
        header_table = Table(header_data, colWidths=[7*cm, 3*cm, 7*cm])
        
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('ALIGN', (-1, 0), (-1, 0), 'RIGHT'),
        ]))
        
        elements.append(header_table)
        
        return elements
    
    def _create_client_box(self, name: str, address: str) -> Table:
        """Cree l'encadre bleu pour le client."""
        content = [[Paragraph(f"<b>{name}</b>", ParagraphStyle(
            name='ClientName',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.white,
            fontName='Helvetica-Bold',
        ))]]
        
        if address:
            content.append([Paragraph(address, ParagraphStyle(
                name='ClientAddress',
                parent=self.styles['Normal'],
                fontSize=9,
                textColor=colors.white,
            ))])
        
        client_table = Table(content, colWidths=[6.5*cm])
        client_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), BDE_BLUE),
            ('TEXTCOLOR', (0, 0), (-1, -1), colors.white),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('BOX', (0, 0), (-1, -1), 2, BDE_BLUE),
        ]))
        
        return client_table
    
    def _build_lines_table(self, data: dict) -> list:
        """Construit le tableau des lignes de facturation."""
        elements = []
        
        # En-tete du tableau
        header_style = ParagraphStyle(
            name='TableHeader',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.white,
            fontName='Helvetica-Bold',
            alignment=TA_CENTER,
        )
        
        table_data = [
            [
                Paragraph("Description", header_style),
                Paragraph("TVA", header_style),
                Paragraph("Montant HT", header_style),
            ]
        ]
        
        # Lignes
        cell_style = ParagraphStyle(
            name='TableCell',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#333333'),
        )
        
        for line in data.get('lines', []):
            total = line.get('total') or (line['quantity'] * line['unit_price'])
            desc = line['description']
            if line['quantity'] != 1:
                desc = f"{desc} (x{int(line['quantity'])})"
            
            table_data.append([
                Paragraph(desc, cell_style),
                Paragraph("", cell_style),
                Paragraph(str(int(total)) if total == int(total) else f"{total:.2f}", 
                         ParagraphStyle('RightCell', parent=cell_style, alignment=TA_RIGHT)),
            ])
        
        lines_table = Table(table_data, colWidths=[11*cm, 3*cm, 3*cm])
        lines_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), BDE_BLUE),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('TOPPADDING', (0, 1), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 10),
            ('ALIGN', (1, 1), (-1, -1), 'RIGHT'),
            ('BOX', (0, 0), (-1, -1), 1, BDE_BLUE),
            ('LINEBELOW', (0, 0), (-1, 0), 1, BDE_BLUE),
            ('LINEBELOW', (0, 1), (-1, -2), 0.5, colors.HexColor('#cccccc')),
            # Barres verticales pour séparer Description | TVA | Montant HT
            ('LINEBEFORE', (1, 0), (1, -1), 1, BDE_BLUE),
            ('LINEBEFORE', (2, 0), (2, -1), 1, BDE_BLUE),
        ]))
        
        elements.append(lines_table)
        elements.append(Spacer(1, 0.5*cm))
        
        return elements
    
    def _build_totals(self, data: dict) -> list:
        """Construit la section des totaux avec bordures."""
        elements = []
        
        subtotal = data.get('subtotal', 0)
        tax_amount = data.get('tax_amount', 0)
        total = data.get('total', subtotal)
        
        label_style = ParagraphStyle(
            name='TotalLabel',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=BDE_BLUE,
            alignment=TA_RIGHT,
        )
        
        value_style = ParagraphStyle(
            name='TotalValue',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=BDE_BLUE,
            fontName='Helvetica-Bold',
            alignment=TA_RIGHT,
        )
        
        # Tableau HT et TVA avec bordures
        totals_data = [
            [Paragraph("HT", label_style), Paragraph(f"{subtotal:.2f} EUR", value_style)],
            [Paragraph("TVA", label_style), Paragraph(f"{tax_amount:.2f} EUR", value_style)],
        ]
        
        totals_table = Table(totals_data, colWidths=[3*cm, 3*cm])
        totals_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'RIGHT'),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
            # Bordures autour de chaque cellule
            ('BOX', (0, 0), (-1, -1), 1, BDE_BLUE),
            ('LINEBEFORE', (1, 0), (1, -1), 1, BDE_BLUE),
            ('LINEBELOW', (0, 0), (-1, 0), 1, BDE_BLUE),
        ]))
        
        # Conteneur pour aligner à droite
        totals_container = Table([[Spacer(1, 1), totals_table]], colWidths=[11*cm, 6*cm])
        totals_container.setStyle(TableStyle([
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        
        elements.append(totals_container)
        
        # Total final
        total_final_data = [
            [Paragraph("Total", ParagraphStyle('TotalFinal', parent=self.styles['Normal'], 
                fontSize=11, textColor=colors.white, fontName='Helvetica-Bold', alignment=TA_CENTER)),
             Paragraph(f"{total:.2f} EUR", ParagraphStyle('TotalFinalValue', parent=self.styles['Normal'],
                fontSize=11, textColor=colors.white, fontName='Helvetica-Bold', alignment=TA_RIGHT))]
        ]
        total_final = Table(total_final_data, colWidths=[3*cm, 3*cm])
        total_final.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), BDE_BLUE),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
            ('BOX', (0, 0), (-1, -1), 1, BDE_BLUE),
        ]))
        
        # Conteneur pour aligner à droite
        total_container = Table([[Spacer(1, 1), total_final]], colWidths=[11*cm, 6*cm])
        total_container.setStyle(TableStyle([
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        
        elements.append(total_container)
        elements.append(Spacer(1, 1*cm))
        
        return elements
    
    def _build_legal_section(self, data: dict) -> list:
        """Construit la section mentions legales et paiement."""
        elements = []
        
        # Mentions legales
        legal_text = """Loi LME du 04-08-2008, les penalites de retard seront calculees sur la base de 3 fois le taux d'interet legal.
Pour tout professionnel, en sus des indemnites de retard, toute somme, y compris l'acompte produira
par cheque a l'ordre de "AECS" ou par virement bancaire."""
        
        elements.append(Paragraph(legal_text, self.styles['LegalText']))
        elements.append(Spacer(1, 0.3*cm))
        
        # IBAN
        bank_key = data.get('bank_account', 'AECS')
        bank_info = BANK_ACCOUNTS.get(bank_key, BANK_ACCOUNTS['AECS'])
        
        iban_text = f"""par cheque a l'ordre de "AECS" ou par virement bancaire.
<b>IBAN: {bank_info['iban']}</b>"""
        
        elements.append(Paragraph(iban_text, self.styles['InvoiceNormal']))
        elements.append(Spacer(1, 0.5*cm))
        
        # Infos association
        aecs_text = f"""<b>{AECS_INFO['name']}</b>
{AECS_INFO['type']}
{AECS_INFO['address']}
{AECS_INFO['city']}
N SIRET: {AECS_INFO['siret']}
N TVA intracommunautaire: {AECS_INFO['tva_intra']}"""
        
        elements.append(Paragraph(aecs_text.replace('\n', '<br/>'), self.styles['InvoiceNormal']))
        elements.append(Spacer(1, 0.5*cm))
        
        return elements
    
    def _build_signature_section(self, data: dict) -> list:
        """Construit la section signature avec image de signature si fournie."""
        elements = []
        
        emission_date = data.get('date_emission')
        if isinstance(emission_date, str):
            emission_date = date.fromisoformat(emission_date)
        date_str = emission_date.strftime("%d/%m/%Y") if emission_date else ""
        
        # Charger la signature si fournie (base64 PNG)
        signature_img = None
        signature_base64 = data.get('signature_image')
        if signature_base64:
            try:
                # Enlever le préfixe data:image/png;base64, si présent
                if ',' in signature_base64:
                    signature_base64 = signature_base64.split(',')[1]
                signature_bytes = base64.b64decode(signature_base64)
                signature_buffer = BytesIO(signature_bytes)
                signature_img = Image(signature_buffer, width=4*cm, height=2*cm, kind='proportional')
            except Exception as e:
                print(f"Erreur chargement signature: {e}")
        
        # Texte du signataire (nom choisi via dropdown : Antoine ou Alexia)
        signer_label = data.get('signer_name') or "Antoine Kerneis - Vice Trésorier"
        # Échapper pour le HTML ReportLab
        signer_label = signer_label.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        signer_info = Paragraph(
            f"<b>{signer_label}</b>",
            self.styles['InvoiceSmall']
        )
        
        # Si signature image existe, l'afficher au-dessus du nom
        if signature_img:
            signer_content = [[signature_img], [signer_info]]
            signer_table = Table(signer_content, colWidths=[5*cm])
            signer_table.setStyle(TableStyle([
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ]))
            signer_element = signer_table
        else:
            signer_element = signer_info
        
        signature_table_data = [
            [
                "",
                Paragraph("Bon pour accord", self.styles['InvoiceNormal']),
                Paragraph(f"Gif-sur-Yvette, le {date_str}", self.styles['InvoiceNormal']),
            ],
            [
                "",
                "",
                signer_element,
            ],
        ]
        
        sig_table = Table(signature_table_data, colWidths=[8*cm, 4.5*cm, 5.5*cm])
        sig_table.setStyle(TableStyle([
            ('ALIGN', (1, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ]))
        
        elements.append(sig_table)
        elements.append(Spacer(1, 2*cm))
        
        return elements


def get_bank_accounts():
    """Retourne la liste des comptes bancaires disponibles."""
    return BANK_ACCOUNTS
