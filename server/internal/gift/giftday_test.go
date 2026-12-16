package gift

import (
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

func TestUpdateCase_GiftDay(t *testing.T) {
	t.Parallel()

	s, _ := openedWithPhotos(t)
	if _, err := s.UpdateCase(1, CaseInput{Date: dueDate, Title: giftTitle, GiftDay: "24/12"}); !hasCode(err, apierr.DateInvalid) {
		t.Errorf("gift day 24/12 = %v, want %s", err, apierr.DateInvalid)
	}

	c, err := s.UpdateCase(1, CaseInput{Date: dueDate, Title: giftTitle, GiftDay: giftDay})
	if err != nil {
		t.Fatal(err)
	}

	if c.GiftDay != giftDay {
		t.Errorf("admin's gift day = %q, want %q", c.GiftDay, giftDay)
	}

	// Her souvenir offers it: her opened case has it.
	if got := s.Calendar().Cases[0].Content.GiftDay; got != giftDay {
		t.Errorf("her gift day = %q, want %q", got, giftDay)
	}
}

func TestSwapGifts_TheGiftDayGoesWithItsGift(t *testing.T) {
	t.Parallel()

	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, false)
		d.Case(1).GiftDay = giftDay
	})

	after, err := s.SwapGifts(1, 2)
	if err != nil {
		t.Fatal(err)
	}

	if after[0].GiftDay != "" || after[1].GiftDay != giftDay {
		t.Errorf("gift days = %q, %q, want none, then %q", after[0].GiftDay, after[1].GiftDay, giftDay)
	}
}
