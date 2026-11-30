def test_inquiries_crm_lifecycle_and_dashboard(client):
    create_res = client.post(
        "/api/inquiries",
        json={
            "title": "Automatyzacja raportów PDF",
            "client_name": "Agencja Kreatywna Iskra",
            "client_email": "biuro@iskra.pl",
            "source": "email",
            "stage": "new",
            "estimated_value": 4800.00,
            "notes": "Proszą o wdrożenie Docker na VPS.",
        },
    )
    assert create_res.status_code == 201
    inquiry = create_res.json()
    assert inquiry["contractor_id"] is not None

    # Move inquiry to won
    move_res = client.patch(f"/api/inquiries/{inquiry['id']}", json={"stage": "won"})
    assert move_res.status_code == 200
    assert move_res.json()["stage"] == "won"

    # Dashboard reflects won value and auto-created contractor
    dash_res = client.get("/api/dashboard/summary")
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert float(dash["won_value"]) >= 4800.00
    assert dash["contractors_count"] >= 1

    # Contractors endpoint returns auto-created client
    contractors_res = client.get("/api/contractors", params={"search": "Iskra"})
    assert contractors_res.status_code == 200
    contractors = contractors_res.json()
    assert len(contractors) == 1
    assert contractors[0]["inquiry_count"] == 1
