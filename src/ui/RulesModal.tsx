import React from 'react';
import { useGameStore } from '../store/gameStore';
import {
  ModalBackdrop,
  ParchmentCard,
  WoodButton,
  WoodPanel,
} from './components/WoodPanel';

export const RulesModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  if (activeModal !== 'rules') return null;

  const sections = [
    {
      title: 'מטרת המשחק',
      body: 'השחקן הראשון שמגיע ל-10 נקודות ניצחון בתורו מנצח! יישוב = 1 נק׳, עיר = 2 נק׳, הדרך הארוכה ביותר (5+ דרכים) = 2 נק׳, הצבא הגדול ביותר (3+ אבירים) = 2 נק׳, וקלפי נקודת ניצחון = 1 נק׳.',
    },
    {
      title: 'שלב ההקמה',
      body: 'כל שחקן ממקם 2 יישובים ו-2 דרכים בסדר נחש (אלון ⬅ דנה ⬅ נועם ⬅ תמר ⬅ תמר ⬅ נועם ⬅ דנה ⬅ אלון). היישוב השני מעניק משאבים התחלתיים מכל משבצת סמוכה! יש לשמור מרחק של לפחות 2 קווים בין יישובים.',
    },
    {
      title: 'מהלך התור',
      body: '1) הטלת קוביות (אפשר לשחק אביר לפני ההטלה). כל השחקנים עם מבנים על משבצות במספר שהוטל מקבלים משאבים. 2) לחיצה ישירה על צמתים ונתיבים בלוח לבנייה (או דרך כפתור קלפי פיתוח לרכישת קלף), ומסחר עם שחקנים או מול הבנק/נמלים. 3) סיום תור.',
    },
    {
      title: 'הטלת 7 והשודד',
      body: 'כאשר יוצא 7: כל שחקן עם יותר מ-7 קלפים משליך חצי (מעוגל מטה). השחקן הפעיל מזיז את השודד למשבצת יבשה אחרת (שלא מייצרת משאבים כל עוד הוא עליה) וגונב קלף מיריב סמוך.',
    },
    {
      title: 'מסחר ונמלים',
      body: 'ניתן לסחור עם הבנק ביחס 4:1, עם נמל כללי ביחס 3:1, ועם נמל משאב ייעודי ביחס 2:1. במסחר מול יריבים ניתן להציע משאבים ולקבל מענה חי מ-3 שחקני ה-AI.',
    },
    {
      title: 'מחירי בנייה',
      body: 'דרך: 1 עץ + 1 לבנים | יישוב: 1 עץ + 1 לבנים + 1 כבשים + 1 חיטה | עיר (שדרוג יישוב): 2 חיטה + 3 מחצב | קלף פיתוח: 1 כבשים + 1 חיטה + 1 מחצב.',
    },
  ];

  return (
    <ModalBackdrop
      onClose={() => setActiveModal('none')}
      maxWidthClass="max-w-2xl"
    >
      <WoodPanel title="חוקי המשחק — קאטאן" className="overflow-hidden flex flex-col">
        <div className="p-4 sm:p-5 overflow-y-auto max-h-[68vh] grid grid-cols-1 sm:grid-cols-2 gap-3">
          {sections.map((s) => (
            <ParchmentCard key={s.title} className="p-3.5 flex flex-col gap-1">
              <h3 className="text-base font-black text-[#4a2c11]">{s.title}</h3>
              <p className="text-xs sm:text-sm text-[#3a2614] leading-relaxed font-medium">
                {s.body}
              </p>
            </ParchmentCard>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-[#75685a]/60 bg-black/20 flex justify-center">
          <WoodButton
            variant="red"
            size="md"
            className="min-w-[140px]"
            onClick={() => setActiveModal('none')}
          >
            סגור
          </WoodButton>
        </div>
      </WoodPanel>
    </ModalBackdrop>
  );
};
