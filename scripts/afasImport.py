import requests
import json
import os
import csv
from datetime import datetime

# --- CONFIGURATIE ---
URL = "https://89734.resttest.afas.online/ProfitRestServices/connectors/PtRealization"
TOKEN = "AfasToken PHRva2VuPjx2ZXJzaW9uPjE8L3ZlcnNpb24+PGRhdGE+RDdGMzNDMTkzQjZDNDM2NjlDM0NBNTdCNkFEMjNGMTUxMjcwNkI2MDI4MUI0QjIzOEI0Q0Q2NkMzREE1OEUxQTwvZGF0YT48L3Rva2VuPg==" # Vervang door je eigen token

def run_afas_import():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    input_file = os.path.join(script_dir, 'generatedPayloads.json')
    log_file = os.path.join(script_dir, f"import_log_{datetime.now().strftime('%Y%m%d_%H%M')}.csv")

    if not os.path.exists(input_file):
        print(f"Fout: {input_file} niet gevonden. Run eerst de generator.")
        return

    with open(input_file, 'r') as f:
        payloads = json.load(f)

    headers = {
        "Content-Type": "application/json",
        "Authorization": TOKEN,
        "Accept-language": "nl-nl"
    }

    print(f"Start import van {len(payloads)} regels naar AFAS...")

    with open(log_file, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['Datum', 'PcId', 'ItemCode', 'Origineel_Aantal', 'Afgerond_Aantal', 'Project', 'Status', 'Melding'])

        for p in payloads:
            fields = p["PtRealization"]["Element"]["Fields"]
            
            # --- AFRONDING LOGICA ---
            # We ronden af op 2 decimalen om 0.49999999 te voorkomen
            origineel_aantal = float(fields['Qu'])
            afgerond_aantal = round(origineel_aantal, 2)
            fields['Qu'] = str(afgerond_aantal) # Update payload met schoon getal

            try:
                response = requests.post(URL, json=p, headers=headers)
                
                if response.status_code in [200, 201]:
                    status = "SUCCES"
                    msg = "Geaccepteerd door AFAS"
                else:
                    status = "FOUT"
                    msg = response.text
                
                writer.writerow([
                    fields['DaTi'], fields['PcId'], fields['ItCd'], 
                    origineel_aantal, afgerond_aantal, fields['RfCs'], status, msg
                ])
                print(f"[{status}] Medewerker {fields['PcId']} - {afgerond_aantal} eenheden")

            except Exception as e:
                writer.writerow([fields['DaTi'], fields['PcId'], fields['ItCd'], origineel_aantal, afgerond_aantal, fields['RfCs'], "CRITICAL", str(e)])
                print(f"[CRITICAL] Systeemfout bij regel {fields['PcId']}")

    print(f"\nImport voltooid. Resultaten staan in: {log_file}")

if __name__ == "__main__":
    run_afas_import()