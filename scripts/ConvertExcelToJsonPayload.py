import pandas as pd
import json
import os
import argparse
import sys

script_dir = os.path.dirname(os.path.abspath(__file__))

# --- CONFIGURATIE ---
CODES = {
    "UREN_100": "F001-01",
    "UREN_200": "F017-02",
    "KM": "FK12-01",
    "DINER_15": "FK13-01",
    "DINER_10.50": "FK13-02"
}

def load_pcid_mapping():
    """Load name to PcId mapping from config file."""
    config_path = os.path.join(script_dir, 'name_to_pcid.json')
    if os.path.exists(config_path):
        with open(config_path, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {}

def generate_payloads(input_file=None, output_file=None, non_interactive=False):
    """
    Generate AFAS payloads from Excel file.
    
    Args:
        input_file: Path to Excel file (optional, defaults to urenBestand.xlsx)
        output_file: Path to output JSON (optional, defaults to generatedPayloads.json)
        non_interactive: If True, use config file for PcId mapping instead of prompting
    """
    file_path = input_file or os.path.join(script_dir, 'urenBestand.xlsx')
    output_file = output_file or os.path.join(script_dir, 'generatedPayloads.json')
    
    print(f"Bezig met inlezen van {file_path}...")
    
    try:
        # We lezen in vanaf regel 10 (index 9) waar de data echt begint.
        df = pd.read_excel(file_path, skiprows=10, header=None, engine='openpyxl')
        
        # We hernoemen alleen de kolommen die we nodig hebben op basis van index
        df = df.rename(columns={
            1: "Datum",
            2: "Project",
            7: "Naam",
            12: "Uren100",
            13: "Uren200",
            16: "KM",
            18: "Diner"
        })
    except Exception as e:
        print(f"Fout bij openen: {e}", file=sys.stderr)
        return False

    # Filter: Verwijder regels waar geen naam in staat (lege regels onderaan)
    df = df.dropna(subset=["Naam"])

    # 3. PcId verzamelen
    name_to_id = {}
    unieke_namen = df["Naam"].unique()
    
    if non_interactive:
        # Load from config file
        config_mapping = load_pcid_mapping()
        print("\n--- PLAATSINGSNUMMERS (PcId) - Non-interactive mode ---")
        
        next_id = 1
        for naam in unieke_namen:
            if str(naam).strip().lower() in ["naam", "totaal"]:
                continue
            
            if naam in config_mapping:
                name_to_id[naam] = config_mapping[naam]
                print(f"  {naam} -> {config_mapping[naam]} (from config)")
            else:
                # Assign next available ID
                while str(next_id) in config_mapping.values():
                    next_id += 1
                name_to_id[naam] = str(next_id)
                print(f"  {naam} -> {next_id} (auto-assigned)")
                next_id += 1
    else:
        print("\n--- PLAATSINGSNUMMERS (PcId) ---")
        for naam in unieke_namen:
            if str(naam).strip().lower() in ["naam", "totaal"]:
                continue
            
            pcid = ""
            while not pcid.isdigit():
                pcid = input(f"Wat is het PcId voor medewerker '{naam}'? ")
                if not pcid.isdigit():
                    print("Fout: Voer een geldig nummer in.")
            name_to_id[naam] = pcid

    # 4. JSON Opslag - Handle existing data
    existing_payloads = []
    
    if not non_interactive:
        # Only ask about overwrite in interactive mode
        if os.path.exists(output_file):
            choice = input(f"\n'{output_file}' bestaat al. [O]verschrijven of [T]oevoegen? ").lower()
            if choice == 't':
                with open(output_file, 'r') as f:
                    existing_payloads = json.load(f)
    # In non-interactive mode, always create fresh output

    # 5. Payload generatie
    new_payloads = []
    unieke_keys = set()
    for p in existing_payloads:
        f = p["PtRealization"]["Element"]["Fields"]
        unieke_keys.add(f"{f['DaTi']}-{f['PcId']}-{f['RfCs']}-{f['ItCd']}")

    for _, row in df.iterrows():
        naam = row["Naam"]
        datum = str(row["Datum"]).split(" ")[0]  # Alleen YYYY-MM-DD
        project = str(row["Project"])
        pcid = name_to_id.get(naam)
        
        if not pcid:
            continue

        def create_afas_element(it_cd, quantity, vait="1"):
            return {
                "PtRealization": {
                    "Element": {
                        "Fields": {
                            "CreateDeclarations": True,
                            "DaTi": datum,
                            "VaIt": vait,
                            "ItCd": it_cd,
                            "Qu": str(round(quantity, 2)),
                            "PcId": pcid,
                            "Pay": True,
                            "Purc": False,
                            "RfCs": project
                        }
                    }
                }
            }

        # Check uren en kosten
        mapping_list = [
            ("Uren100", CODES['UREN_100'], "1"),
            ("Uren200", CODES['UREN_200'], "1"),
            ("KM",      CODES['KM'],  "6"),
            ("Diner",   "",    "6")
        ]

        for col_name, code, vait in mapping_list:
            try:
                val = float(row[col_name])
                if val > 0:
                    if col_name == "Diner":
                        if val == 15:
                            code = CODES['DINER_15']
                        elif val == 10.50:
                            code = CODES['DINER_10.50']
                        else:
                            continue

                    fingerprint = f"{datum}-{pcid}-{project}-{code}"
                    if fingerprint not in unieke_keys:
                        new_payloads.append(create_afas_element(code, val, vait))
            except:
                continue

    with open(output_file, 'w') as f:
        json.dump(existing_payloads + new_payloads, f, indent=4)
    
    print(f"\nKlaar! {len(new_payloads)} nieuwe regels aangemaakt.")
    print(f"Output: {output_file}")
    return True


def main():
    parser = argparse.ArgumentParser(description='Convert Excel to AFAS JSON payload')
    parser.add_argument('--input', '-i', type=str, help='Path to input Excel file')
    parser.add_argument('--output', '-o', type=str, help='Path to output JSON file')
    parser.add_argument('--non-interactive', action='store_true', 
                        help='Run without prompts, use config file for PcId mapping')
    
    args = parser.parse_args()
    
    success = generate_payloads(
        input_file=args.input,
        output_file=args.output,
        non_interactive=args.non_interactive
    )
    
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()