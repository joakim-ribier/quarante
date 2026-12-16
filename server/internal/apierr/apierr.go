// Package apierr lists the codes of the API's errors. The server words none:
// the page does, each code having its words in ui/src/locales (errors.<code>).
package apierr

// What any request may answer, and the logins.
const (
	BadRequest  = "bad_request"
	NotFound    = "not_found"
	ServerError = "server_error"
	// OriginRefused: a change asked by another site's page.
	OriginRefused       = "origin_refused"
	TooManyRequests     = "too_many_requests"
	LinkInvalid         = "link_invalid"
	LoginRequired       = "login_required"
	PasswordWrong       = "password_wrong"
	AdminTooManyTries   = "admin_too_many_tries"
	VisitorTooManyTries = "visitor_too_many_tries"

	PhotoMissing    = "photo_missing"
	OriginalMissing = "original_missing"
	ImageMissing    = "image_missing"
	UploadInvalid   = "upload_invalid"
	PhotoUnreadable = "photo_unreadable"

	TestAddressInvalid = "test_address_invalid"
	MailAddressMissing = "mail_address_missing"
	CaseNotReady       = "case_not_ready"
	MailDisabled       = "mail_disabled"
	MailNotSent        = "mail_not_sent"
)

// What a value or a case's state does not allow (gift.InputError,
// gift.StateError).
const (
	// FieldRequired and FieldTooLong name the field in the param
	// "field", as the JSON names it.
	FieldRequired = "field_required"
	FieldTooLong  = "field_too_long"

	DateInvalid       = "date_invalid"
	TimeInvalid       = "time_invalid"
	ColorInvalid      = "color_invalid"
	BackgroundInvalid = "background_invalid"
	LangInvalid       = "lang_invalid"
	PositionInvalid   = "position_invalid"
	SourceInvalid     = "source_invalid"
	CropInvalid       = "crop_invalid"

	// PhotoTooBig and OriginalTooBig give the most megabytes in the
	// param "max".
	PhotoTooBig           = "photo_too_big"
	PhotoNotJPEG          = "photo_not_jpeg"
	PhotoInvalid          = "photo_invalid"
	OriginalTooBig        = "original_too_big"
	OriginalFormatUnknown = "original_format_unknown"

	MemoryDuplicate = "memory_duplicate"
	// ReplyPhotosFull gives the most photos in the param "max".
	ReplyPhotosFull     = "reply_photos_full"
	ReplyPhotoDuplicate = "reply_photo_duplicate"
	SouvenirAlreadyMade = "souvenir_already_made"
	// RecipeInvalid: a souvenir's recipe with a photo neither hers nor the
	// collage's, too many photos or an unknown theme.
	RecipeInvalid = "recipe_invalid"

	TitleRequiredWhileActive = "title_required_while_active"
	DateRequiredWhileActive  = "date_required_while_active"
	TitleRequiredToActivate  = "title_required_to_activate"
	DateRequiredToActivate   = "date_required_to_activate"
	CaseAlreadyOpened        = "case_already_opened"
	// CaseNotMovable gives the case, activated or opened, in the param "n".
	CaseNotMovable = "case_not_movable"
	// CaseSame: a case swapped with itself.
	CaseSame = "case_same"
	// InsertNoRoom: no empty case after case "n" for the gifts to move into.
	InsertNoRoom = "insert_no_room"
	// InsertOpened gives the opened case, which cannot move, in the param "n".
	InsertOpened = "insert_opened"
	// RemoveNotEmpty: case "n" holds a gift; it is emptied first.
	RemoveNotEmpty = "remove_not_empty"
	// RemoveNothingAfter: no gift right after case "n" to move back into it.
	RemoveNothingAfter = "remove_nothing_after"
	// RemoveOpened gives the opened case, which cannot move, in the param "n".
	RemoveOpened = "remove_opened"

	MailAddressInvalid = "mail_address_invalid"
	// SenderNameInvalid gives the most characters in the param "max".
	SenderNameInvalid = "sender_name_invalid"
)
