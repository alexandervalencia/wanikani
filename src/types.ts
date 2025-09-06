export type Kanji = {
  created_at: string;
  level: number;
  slug: string;
  hidden_at: null;
  document_url: string;
  characters: string;
  meanings: {
    meaning: string;
    primary: boolean;
    accepted_answer: boolean;
  }[];
  auxiliary_meanings: {
    meaning: string;
    type: string;
  }[];
  readings: {
    reading: string;
    primary: boolean;
    accepted_answer: boolean;
    type: string;
  }[];
  component_subject_ids: number[];
  amalgamation_subject_ids: number[];
  visually_similar_subject_ids: number[];
  meaning_mnemonic: string;
  meaning_hint: string;
  reading_mnemonic: string;
  reading_hint: string;
  lesson_position: number;
  spaced_repetition_system_id: number;
} | {
  created_at: string;
  level: number;
  slug: string;
  hidden_at: null;
  document_url: string;
  characters: string;
  meanings: {
    meaning: string;
    primary: boolean;
    accepted_answer: boolean;
  }[];
  auxiliary_meanings: never[];
  readings: {
    reading: string;
    primary: boolean;
    accepted_answer: boolean;
    type: string;
  }[];
  component_subject_ids: number[];
  amalgamation_subject_ids: number[];
  visually_similar_subject_ids: number[];
  meaning_mnemonic: string;
  meaning_hint: null;
  reading_mnemonic: string;
  reading_hint: string;
  lesson_position: number;
  spaced_repetition_system_id: number;
};

export type Vocab = {
  id: number;
  object: string;
  url: string;
  data_updated_at: string;
  data: {
    created_at: string;
    level: number;
    slug: string;
    hidden_at: string | null;
    document_url: string;
    characters: string;
    meanings: {
      meaning: string;
      primary: boolean;
      accepted_answer: boolean;
    }[];
    auxiliary_meanings: {
      meaning: string;
      type: string;
    }[];
    readings: {
      reading: string;
      primary: boolean;
      accepted_answer: boolean;
    }[];
    parts_of_speech: string[];
    component_subject_ids: number[];
    meaning_mnemonic: string;
    reading_mnemonic: string;
    context_sentences: {
      en: string;
      ja: string;
    }[];
    pronunciation_audios: {
      url: string;
      metadata: {
        gender: string;
        source_id: number;
        pronunciation: string;
        voice_actor_id: number;
        voice_actor_name: string;
        voice_description: string;
      };
      content_type: string;
    }[];
    lesson_position: number;
    spaced_repetition_system_id: number;
  };
};

export type ReviewStatistic = {
  id: number;
  object: string;
  url: string;
  data_updated_at: string;
  data: {
    created_at: string;
    subject_id: number;
    subject_type: string;
    meaning_correct: number;
    meaning_incorrect: number;
    meaning_max_streak: number;
    meaning_current_streak: number;
    reading_correct: number;
    reading_incorrect: number;
    reading_max_streak: number;
    reading_current_streak: number;
    percentage_correct: number;
    hidden: boolean;
  };
};

export type Subject = {
  id: number;
  object: string;
  url: string;
  data_updated_at: string;
  data: {
    created_at: string;
    level: number;
    slug: string;
    hidden_at: string | null;
    document_url: string;
    characters: string | null;
    meanings: {
      meaning: string;
      primary: boolean;
      accepted_answer: boolean;
    }[];
    auxiliary_meanings?: {
      meaning: string;
      type: string;
    }[];
    readings?: {
      reading: string;
      primary: boolean;
      accepted_answer: boolean;
      type?: string;
    }[];
    parts_of_speech?: string[];
    component_subject_ids?: number[];
    amalgamation_subject_ids?: number[];
    visually_similar_subject_ids?: number[];
    meaning_mnemonic: string;
    meaning_hint?: string | null;
    reading_mnemonic?: string;
    reading_hint?: string | null;
    context_sentences?: {
      en: string;
      ja: string;
    }[];
    pronunciation_audios?: {
      url: string;
      metadata: {
        gender: string;
        source_id: number;
        pronunciation: string;
        voice_actor_id: number;
        voice_actor_name: string;
        voice_description: string;
      };
      content_type: string;
    }[];
    lesson_position?: number;
    spaced_repetition_system_id: number;
    character_images?: {
      url: string;
      metadata: {
        color: string;
        dimensions: string;
        style_name: string;
      };
      content_type: string;
    }[];
  };
};

export type Assignment = {
  id: number;
  object: string;
  url: string;
  data_updated_at: string;
  data: {
    created_at: string;
    subject_id: number;
    subject_type: string;
    srs_stage: number;
    unlocked_at: string | null;
    started_at: string | null;
    passed_at: string | null;
    burned_at: string | null;
    available_at: string | null;
    resurrected_at: string | null;
    hidden: boolean;
  };
};
