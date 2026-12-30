export type PaletteId = 'adaptive' | 'linen-olive' | 'obsidian-amber' | 'mineral-slate' | 'parchment-espresso';

export type FontPairingId = 'editorial' | 'architectural' | 'gallery';

export type BubblePhysicsMode = 'gravity' | 'float' | 'orbit';

export type GalleryLayoutMode = 'grid' | 'mosaic' | 'list';

export type OfferingCategory = 'Experiencias' | 'Pedidos' | 'Espacios';

export type FormMode = 'reservation' | 'order';

export type CustomFieldType = 'text' | 'textarea' | 'select';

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
  headlinePrimary: string;
  headlineAccent: string;
  subtitle: string;
  description: string;
  location: string;
  hours: string;
  whatsappPhone: string;
  webhookUrl: string;
  contactEmail: string;
  currencySymbol: string;
  reservationLeadText: string;
  orderLeadText: string;
  availableTimeSlots: string[];
  allowFileAttachments: boolean;
  fileAttachmentHint: string;
}

export interface BusinessTemplate {
  profile: BusinessProfile;
  offerings: OfferingItem[];
  customFields: CustomFormField[];
  paletteId: PaletteId;
  fontPairingId: FontPairingId;
  bubbleMode: BubblePhysicsMode;
}

export interface ExtractedColors {
  accent: string;
  accentInk: string;
  ambientA: string;
  ambientB: string;
  ambientC: string;
}

export interface SubmissionRecord {
  id: string;
  createdAt: string;
  mode: FormMode;
  offeringTitle: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  date: string;
  time: string;
  quantity: number;
  notes: string;
  customValues: Record<string, string>;
  attachments: { name: string; sizeLabel: string; type: string }[];
  whatsappUrl: string;
  webhookStatus: 'none' | 'sent' | 'error';
  webhookMessage?: string;
}
