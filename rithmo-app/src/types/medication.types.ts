export interface MedicationType {
  id: number;
  name: string;
  description: string;
  icon: string;
  color: string;
  is_active: boolean;
}

export type MedicationTypeRequest = Omit<MedicationType, 'id'>;

export interface MedicationDrug {
  id: number;
  name: string;
  generic_name: string;
  medication_type: number;
  description: string;
  common_dosages: string[];
  side_effects: string;
  contraindications: string;
  is_prescription: boolean;
  is_active: boolean;
}

export type MedicationDrugRequest = Omit<MedicationDrug, 'id'>;

export interface MedicationInteractionWarning {
  with_medication: string;
  interaction_type: 'minor' | 'moderate' | 'major' | 'severe' | string;
  description: string;
  recommendation: string;
}

export interface UserMedication {
  id: number;
  /** Catalog drug, or null when the user typed the name (custom_name). */
  medication: number | null;
  custom_name: string;
  dosage: string;
  frequency: 'daily' | 'twice_daily' | 'three_times_daily' | 'weekly' | 'monthly' | 'as_needed' | 'custom' | string;
  custom_frequency: string;
  start_date: string;
  end_date: string | null;
  notes: string;
  is_active: boolean;
  reason?: string;
  /** Local reminder times, "HH:MM". Writing replaces them; [] removes them. */
  reminder_times?: string[];
  // Read-only fields computed by UserMedicationSerializer
  medication_name?: string;
  medication_details?: MedicationDrug;
  logs_count?: number;
  last_taken?: string | null;
  potential_interactions?: MedicationInteractionWarning[];
  created_at?: string;
}

export type UserMedicationRequest = Omit<
  UserMedication,
  'id' | 'medication_name' | 'medication_details' | 'logs_count' | 'last_taken' | 'potential_interactions' | 'created_at'
>;

export interface MedicationLog {
  id: number;
  user_medication: number;
  date_taken: string;
  dosage_taken: string;
  effectiveness: number;
  side_effects_experienced: string;
  notes: string;
}

export type MedicationLogRequest = Omit<MedicationLog, 'id'>;

/** A new medication: a typed name is enough; the rest is optional. */
export interface NewUserMedication {
  custom_name: string;
  dosage?: string;
  frequency: string;
  reminder_times?: string[];
  utc_offset_minutes?: number;
}

export type UserMedicationPatch = Partial<
  Pick<UserMedication, 'custom_name' | 'dosage' | 'frequency' | 'is_active' | 'reminder_times'>
> & { utc_offset_minutes?: number };

export type DoseStatus = 'taken' | 'skipped' | null;

/** One planned dose today (GET /api/medications/my-medications/today/). */
export interface MedicationDose {
  medication_id: number;
  name: string;
  dosage: string;
  /** "HH:MM", or null for a dose without a set time. */
  time: string | null;
  status: DoseStatus;
  event_id: number | null;
}

export interface AsNeededMedication {
  medication_id: number;
  name: string;
  dosage: string;
  taken_today: number;
}

export interface MedicationsToday {
  date: string;
  doses: MedicationDose[];
  as_needed: AsNeededMedication[];
  /** Planned vs taken doses over the last 7 days, today included. */
  week: { planned: number; taken: number };
  has_medications: boolean;
}

export interface MarkDoseRequest {
  medication_id: number;
  date: string;
  time: string | null;
  status: DoseStatus;
}

export interface MedicationReminder {
  id: number;
  user_medication: number;
  reminder_time: string;
  is_active: boolean;
  days_of_week: number[];
}

export type MedicationReminderRequest = Omit<MedicationReminder, 'id'>;
