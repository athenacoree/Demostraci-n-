export type BusinessType =
  | 'gastronomia'
  | 'floristeria'
  | 'bienestar'
  | 'estudio-creativo'
  | 'boutique'
  | 'servicios';

export type PaletteId =
  | 'adaptive'
  | 'linen-olive'
  | 'obsidian-amber'
  | 'mineral-slate'
  | 'parchment-espresso';

export type FontPairingId = 'editorial' | 'architectural' | 'gallery';

export type BubblePhysicsMode = 'gravity' | 'float' | 'orbit';

export type OfferingCategory = 'Experiencias' | 'Pedidos' | 'Espacios';

export type FormMode = 'reservation' | 'order';

export type CustomFieldType = 'text' | 'textarea' | 'select';

export type ReservationStatus =
  | 'received'
  | 'confirmed'
  | 'cancelled'
  | 'completed';

export interface PaletteDefinition {
  id: PaletteId;
  name: string;
  description: string;
  isDark: boolean;
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  ink: string;
  inkMuted: string;
  border: string;
  accent: string;
  accentInk: string;
  ambientA: string;
  ambientB: string;
  ambientC: string;
  bubbleRim: string;
  swatches: [string, string, string];
}

export interface FontPairingDefinition {
  id: FontPairingId;
  name: string;
  description: string;
  display: string;
  body: string;
  mono: string;
  displayLabel: string;
  bodyLabel: string;
}

export interface OfferingItem {
  id: string;
  title: string;
  category: OfferingCategory;
  shortNote: string;
  description: string;
  price: number;
  priceLabel: string;
  durationOrUnit: string;
  imageUrl: string;
  imageAlt: string;
  bubbleSize: 'sm' | 'md' | 'lg';
  bookingMode: FormMode;
  featured: boolean;
  fallbackColor: string;
}

export interface CustomFormField {
  id: string;
  label: string;
  type: CustomFieldType;
  placeholder: string;
  required: boolean;
  appliesTo: 'both' | FormMode;
  options?: string[];
}

export interface BusinessProfile {
  name: string;
  businessType: BusinessType;
  logoUrl?: string;
  headlinePrimary: string;
  headlineAccent: string;
  subtitle: string;
  description: string;
  aboutStory: string;
  location: string;
  hours: string;
  whatsappPhone: string;
  webhookUrl: string;
  hasExternalIntegration?: boolean;
  contactEmail: string;
  currencySymbol: string;
  reservationLeadText: string;
  orderLeadText: string;
  availableTimeSlots: string[];
  allowFileAttachments: boolean;
  fileAttachmentHint: string;
}

export interface DesignPreferences {
  autoAdapt: boolean;
  overridePaletteId?: PaletteId;
  overrideFontPairingId?: FontPairingId;
  overrideBubbleMode?: BubblePhysicsMode;
}

export interface BusinessTemplate {
  profile: BusinessProfile;
  offerings: OfferingItem[];
  customFields: CustomFormField[];
  design: DesignPreferences;
}

export interface ExtractedColors {
  accent: string;
  accentInk: string;
  ambientA: string;
  ambientB: string;
  ambientC: string;
}

export interface AdaptiveDesignReport {
  isDark: boolean;
  dominantHex: string;
  secondaryHex: string;
  contrastRatioAccent: number;
  contrastRatioText: number;
  analyzedImagesCount: number;
  selectedFontId: FontPairingId;
  selectedBubbleMode: BubblePhysicsMode;
  cardRadiusPx: number;
  photoFilter: string;
  reasoningSummary: string;
  tokens: {
    canvas: string;
    surface: string;
    surfaceSubtle: string;
    ink: string;
    inkMuted: string;
    border: string;
    accent: string;
    accentInk: string;
    ambientA: string;
    ambientB: string;
    ambientC: string;
    bubbleRim: string;
  };
}

export interface ReservationRecord {
  id: string;
  trackingCode: string;
  createdAt: string;
  updatedAt: string;
  mode: FormMode;
  status: ReservationStatus;
  offeringId?: string;
  offeringTitle: string;
  estimatedTotal: number;
  currencySymbol: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  date: string;
  time: string;
  quantity: number;
  notes?: string;
  customValues?: Record<string, string>;
  attachments?: { name: string; sizeLabel: string; type: string; url?: string }[];
  whatsappUrl: string;
  businessNote: string;
  webhookStatus: 'not_configured' | 'sent' | 'error';
  webhookDetail?: string;
}
