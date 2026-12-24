"use client";

interface DocumentHeaderProps {
  isEditing: boolean;
  fullName: string;
  city: string;
  phone: string;
  email: string;
  onFullNameChange: (val: string) => void;
  onCityChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onEmailChange: (val: string) => void;
}

const MAX_NAME_LENGTH = 120;
const MAX_CITY_LENGTH = 80;
const MAX_PHONE_LENGTH = 40;
const MAX_EMAIL_LENGTH = 160;

function sanitizeHeaderValue(value: string, maxLength: number): string {
  return value
    .replace(/[\r\n\t\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, maxLength);
}

function formatDisplayValue(value: string, maxLength: number, fallback: string): string {
  const cleaned = sanitizeHeaderValue(value, maxLength).trim();
  return cleaned || fallback;
}

export function DocumentHeader({
  isEditing,
  fullName,
  city,
  phone,
  email,
  onFullNameChange,
  onCityChange,
  onPhoneChange,
  onEmailChange,
}: DocumentHeaderProps) {
  const displayName = formatDisplayValue(fullName, MAX_NAME_LENGTH, "Etunimi Sukunimi");
  const displayCity = formatDisplayValue(city, MAX_CITY_LENGTH, "Paikkakunta");
  const displayPhone = formatDisplayValue(phone, MAX_PHONE_LENGTH, "Puhelinnumero");
  const displayEmail = formatDisplayValue(email, MAX_EMAIL_LENGTH, "Sähköposti");

  return (
    <header className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-8 mb-8 border-b border-slate-200 dark:border-slate-800 print:grid-cols-3 print:border-b-0 print:pb-6 print:mb-6 text-sm text-slate-700 dark:text-slate-300 print:text-black print:text-[12pt]">
      <div className="space-y-0.5 min-w-0">
        {isEditing ? (
          <div className="space-y-2 print:hidden" role="group" aria-label="Ylätunnisteen tiedot">
            <input
              type="text"
              value={fullName}
              onChange={(e) =>
                onFullNameChange(sanitizeHeaderValue(e.target.value, MAX_NAME_LENGTH))
              }
              maxLength={MAX_NAME_LENGTH}
              autoComplete="name"
              aria-label="Koko nimi"
              placeholder="Etunimi Sukunimi"
              className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="text"
              value={city}
              onChange={(e) =>
                onCityChange(sanitizeHeaderValue(e.target.value, MAX_CITY_LENGTH))
              }
              maxLength={MAX_CITY_LENGTH}
              autoComplete="address-level2"
              aria-label="Paikkakunta"
              placeholder="Paikkakunta"
              className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) =>
                onPhoneChange(sanitizeHeaderValue(e.target.value, MAX_PHONE_LENGTH))
              }
              maxLength={MAX_PHONE_LENGTH}
              autoComplete="tel"
              aria-label="Puhelinnumero"
              placeholder="Puhelinnumero"
              className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="email"
              value={email}
              onChange={(e) =>
                onEmailChange(sanitizeHeaderValue(e.target.value, MAX_EMAIL_LENGTH))
              }
              maxLength={MAX_EMAIL_LENGTH}
              autoComplete="email"
              aria-label="Sähköposti"
              placeholder="Sähköposti"
              className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        ) : null}

        <div className={isEditing ? "print:block hidden" : "block"}>
          <p className="font-bold text-slate-900 dark:text-white print:text-black break-words">
            {displayName}
          </p>
          <p className="break-words">{displayCity}</p>
          <p className="break-words">{displayPhone}</p>
          <p className="break-all">{displayEmail}</p>
        </div>
      </div>

      <div className="flex flex-col justify-between sm:pl-6 lg:pl-[120px] print:pl-[120px]">
        <p className="font-bold text-slate-900 dark:text-white print:text-black">
          Työhakemus
        </p>
        <p className="mt-1 sm:mt-auto">{new Date().toLocaleDateString("fi-FI")}</p>
      </div>

      <div className="sm:text-right print:text-right font-bold">
        <p>1 (2)</p>
      </div>
    </header>
  );
}