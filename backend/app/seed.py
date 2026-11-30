from datetime import date, timedelta
from decimal import Decimal
from sqlalchemy.orm import Session

from app.models import Contractor, Inquiry, Invoice, SyncLog


def seed_initial_data(db: Session) -> None:
    if db.query(Contractor).count() > 0 or db.query(Invoice).count() > 0:
        return

    today = date.today()

    contractors = [
        Contractor(
            name="Kancelaria Rachunkowa Meritum Sp. z o.o.",
            nip="525-267-47-98",
            email="faktury@meritum-ksiegowosc.pl",
            phone="+48 22 412 33 10",
            address="ul. Mokotowska 49, 00-542 Warszawa",
            contractor_type="vendor",
            notes="Stała obsługa księgowa i JPK.",
        ),
        Contractor(
            name="BalticCloud Hosting S.A.",
            nip="584-275-19-40",
            email="billing@balticcloud.pl",
            phone="+48 58 770 12 00",
            address="al. Grunwaldzka 472, 80-309 Gdańsk",
            contractor_type="vendor",
            notes="Infrastruktura serwerowa VPS i kopie zapasowe.",
        ),
        Contractor(
            name="Drukarnia Offsetowa Kwadrat Sp. j.",
            nip="677-241-08-12",
            email="biuro@drukarnia-kwadrat.pl",
            phone="+48 12 634 88 21",
            address="ul. Wadowicka 8A, 30-415 Kraków",
            contractor_type="both",
            notes="Materiały reklamowe i stały odbiorca wdrożeń IT.",
        ),
        Contractor(
            name="Studio Architektoniczne Forma",
            nip="779-248-91-33",
            email="kontakt@studioforma.pl",
            phone="+48 61 820 45 19",
            address="ul. Święty Marcin 29, 61-806 Poznań",
            contractor_type="client",
            notes="Zainteresowani automatyzacją obiegu dokumentów kosztowych.",
        ),
        Contractor(
            name="Warsztat Mechaniczny AutoPro",
            nip="954-279-61-04",
            email="serwis@autopro-slask.pl",
            phone="+48 32 701 92 44",
            address="ul. Chorzowska 108, 40-101 Katowice",
            contractor_type="client",
            notes="Zapytanie z polecenia o prosty CRM i raporty w Excelu.",
        ),
    ]
    db.add_all(contractors)
    db.flush()

    invoices = [
        Invoice(
            invoice_number="FV/2026/11/0142",
            vendor_name=contractors[0].name,
            vendor_nip=contractors[0].nip,
            issue_date=today - timedelta(days=3),
            due_date=today + timedelta(days=11),
            net_amount=Decimal("1600.00"),
            vat_rate=23,
            vat_amount=Decimal("368.00"),
            gross_amount=Decimal("1968.00"),
            currency="PLN",
            category="Księgowość",
            status="pending_review",
            source="email",
            source_email="faktury@meritum-ksiegowosc.pl",
            file_name="FV_2026_11_0142_Meritum.pdf",
            extraction_confidence=0.97,
            raw_excerpt="Faktura VAT nr FV/2026/11/0142. Sprzedawca: Kancelaria Rachunkowa Meritum Sp. z o.o. NIP: 525-267-47-98. Usługa księgowa za bieżący okres. Razem brutto: 1 968,00 PLN.",
            contractor_id=contractors[0].id,
        ),
        Invoice(
            invoice_number="FV/2026/11/0988",
            vendor_name=contractors[1].name,
            vendor_nip=contractors[1].nip,
            issue_date=today - timedelta(days=6),
            due_date=today + timedelta(days=8),
            net_amount=Decimal("490.00"),
            vat_rate=23,
            vat_amount=Decimal("112.70"),
            gross_amount=Decimal("602.70"),
            currency="PLN",
            category="Hosting i IT",
            status="approved",
            source="email",
            source_email="billing@balticcloud.pl",
            file_name="FV_2026_11_0988_BalticCloud.pdf",
            extraction_confidence=0.99,
            raw_excerpt="Faktura VAT nr FV/2026/11/0988. BalticCloud Hosting S.A. Serwer VPS 4 vCPU + backup snapshot. Razem brutto: 602,70 PLN.",
            contractor_id=contractors[1].id,
        ),
        Invoice(
            invoice_number="FV/2026/11/0054",
            vendor_name=contractors[2].name,
            vendor_nip=contractors[2].nip,
            issue_date=today - timedelta(days=18),
            due_date=today - timedelta(days=4),
            net_amount=Decimal("850.00"),
            vat_rate=23,
            vat_amount=Decimal("195.50"),
            gross_amount=Decimal("1045.50"),
            currency="PLN",
            category="Marketing",
            status="overdue",
            source="upload",
            file_name="FV_2026_11_0054_Kwadrat.pdf",
            extraction_confidence=0.92,
            raw_excerpt="Faktura VAT nr FV/2026/11/0054. Drukarnia Offsetowa Kwadrat Sp. j. Druk katalogów ofertowych A4 (500 szt.). Do zapłaty: 1 045,50 PLN.",
            contractor_id=contractors[2].id,
        ),
        Invoice(
            invoice_number="FV/2026/10/1190",
            vendor_name="Energia Biznes Polska Sp. z o.o.",
            vendor_nip="526-021-15-87",
            issue_date=today - timedelta(days=25),
            due_date=today - timedelta(days=11),
            net_amount=Decimal("1120.00"),
            vat_rate=23,
            vat_amount=Decimal("257.60"),
            gross_amount=Decimal("1377.60"),
            currency="PLN",
            category="Biuro i media",
            status="paid",
            source="email",
            source_email="efaktura@energiabiznes.pl",
            file_name="FV_2026_10_1190_Energia.pdf",
            extraction_confidence=0.95,
            raw_excerpt="Faktura rozliczeniowa za energię elektryczną — lokal biurowy. Kwota brutto: 1 377,60 PLN.",
        ),
    ]
    db.add_all(invoices)

    inquiries = [
        Inquiry(
            title="Automatyzacja odczytu faktur kosztowych z Gmaila",
            client_name=contractors[3].name,
            client_email=contractors[3].email,
            client_phone=contractors[3].phone,
            source="email",
            stage="quoting",
            estimated_value=Decimal("6800.00"),
            deadline=today + timedelta(days=7),
            notes="Przetwarzają ok. 120 faktur PDF miesięcznie. Chcą eksport do Google Sheets + prosty widok zatwierdzania.",
            contractor_id=contractors[3].id,
        ),
        Inquiry(
            title="Wdrożenie mini-CRM dla zapytań serwisowych",
            client_name=contractors[4].name,
            client_email=contractors[4].email,
            client_phone=contractors[4].phone,
            source="referral",
            stage="offer_sent",
            estimated_value=Decimal("4500.00"),
            deadline=today + timedelta(days=4),
            notes="Wysłano wycenę wdrożenia na serwerze VPS w kontenerach Docker. Umówiona prezentacja demo.",
            contractor_id=contractors[4].id,
        ),
        Inquiry(
            title="Integracja bazy kontrahentów z arkuszem rozliczeń",
            client_name=contractors[2].name,
            client_email=contractors[2].email,
            client_phone=contractors[2].phone,
            source="phone",
            stage="won",
            estimated_value=Decimal("5200.00"),
            deadline=today - timedelta(days=2),
            notes="Zaakceptowana oferta po testach wersji demonstracyjnej z zespołem administracji.",
            contractor_id=contractors[2].id,
        ),
        Inquiry(
            title="Automatyczne przypomnienia o terminach płatności",
            client_name="Klinika Stomatologiczna Uśmiech",
            client_email="recepcja@klinikausmiech.pl",
            client_phone="+48 602 331 904",
            source="form",
            stage="new",
            estimated_value=Decimal("3200.00"),
            deadline=today + timedelta(days=12),
            notes="Nowe zapytanie ze strony WWW — proszą o kontakt telefoniczny i krótkie demo.",
        ),
    ]
    db.add_all(inquiries)

    db.add(
        SyncLog(
            sync_type="imap",
            status="success",
            items_processed=3,
            message="Zsynchronizowano skrzynkę pocztową — zaimportowano 3 faktury PDF i powiązano kontrahentów w CRM.",
        )
    )
    db.commit()
