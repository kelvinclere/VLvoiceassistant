export interface LabActivityStep {
  id?: string | number;
  txt: string;
  hint?: string;
}

export interface LabActivity {
  id: string;
  label: string;
  steps: LabActivityStep[];
}
