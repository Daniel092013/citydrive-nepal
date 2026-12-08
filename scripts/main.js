/* =========================================================
   CityDrive - main script (jQuery)
   ---------------------------------------------------------
   One file is shared by every page. Each section first
   checks that its element exists on the current page
   (e.g. if ($("#searchForm").length)), so code for one page
   never runs - or breaks - on another.

   Sections:
   1. Helpers (dates, sessionStorage, logged-in user)
   2. Mobile menu
   2b. Login state in the menu (Log in / Log out)
   3. Form validation (used by every form)
   4. Find a Car: search filter
   5. Vehicle details: fill page from ?car=
   6. Contact: booking form
   7. Thank you page
   7b. Weather forecast (thank-you page)
   8. Demo login and sign up
   9. 3D tilt effect on photos
   ========================================================= */

// $(function () { ... }) waits until the HTML has loaded,
// so jQuery can find every element.
$(function () {
    "use strict";

    // Reads values after "?" in the address, e.g. ?car=suv
    var params = new URLSearchParams(window.location.search);


    /* =====================================================
       1. HELPERS
       ===================================================== */

    // Today's date as "YYYY-MM-DD" in the user's own time
    // zone. (toISOString() uses UTC time, which in Nepal
    // (UTC+5:45) gives yesterday's date before 5:45 AM.)
    function todayString() {
        var now = new Date();
        var month = String(now.getMonth() + 1).padStart(2, "0");
        var day = String(now.getDate()).padStart(2, "0");
        return now.getFullYear() + "-" + month + "-" + day;
    }

    // Turns "2026-12-24" into "24 December 2026" for display.
    // "T00:00:00" makes the browser read it as local time.
    function formatDate(dateString) {
        var date = new Date(dateString + "T00:00:00");
        return date.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    // sessionStorage keeps data only while this browser tab
    // is open. It can only store text, so objects are turned
    // into JSON text and back. try/catch is used because
    // some private-browsing modes block storage completely.
    function saveData(key, object) {
        try {
            sessionStorage.setItem(key, JSON.stringify(object));
        } catch (error) {
            // Storage blocked: the site still works, the
            // details just will not be remembered.
        }
    }

    function loadData(key) {
        try {
            return JSON.parse(sessionStorage.getItem(key));
        } catch (error) {
            return null;
        }
    }

    function removeData(key) {
        try {
            sessionStorage.removeItem(key);
        } catch (error) {
            // Storage blocked: there is nothing to remove
        }
    }

    // The logged-in user ({ name, email }), or null if nobody
    // is logged in. Saved by the login form (section 8).
    function getUser() {
        return loadData("citydriveUser");
    }

    // After logging in, the user is sent back to the page in
    // ?next=. Only our own pages are allowed (e.g.
    // "contact.html?car=suv"), so a link from another website
    // cannot use our login page to send people elsewhere.
    function isSafeNext(next) {
        return /^[a-z]+\.html(\?car=[a-z]+)?$/.test(next);
    }

    // Stop users choosing a date in the past
    $('input[type="date"]').attr("min", todayString());


    /* =====================================================
       2. MOBILE MENU
       ===================================================== */
    var $menuButton = $(".menu-toggle");
    var $nav = $("#nav");

    function openMenu() {
        $nav.addClass("is-open");
        // aria-expanded tells screen readers if the menu is open
        $menuButton.attr("aria-expanded", "true");
    }

    function closeMenu() {
        $nav.removeClass("is-open");
        $menuButton.attr("aria-expanded", "false");
    }

    $menuButton.on("click", function () {
        if ($nav.hasClass("is-open")) {
            closeMenu();
        } else {
            openMenu();
        }
    });

    // Close the menu when a link inside it is clicked
    // (needed for links to #sections on the same page).
    $nav.on("click", "a", closeMenu);

    // Escape closes the menu - expected keyboard behaviour.
    // Focus goes back to the button so keyboard users do not
    // lose their place on the page.
    $(document).on("keydown", function (event) {
        if (event.key === "Escape" && $nav.hasClass("is-open")) {
            closeMenu();
            $menuButton.trigger("focus");
        }
    });


    /* =====================================================
       2b. LOGIN STATE IN THE MENU
       Runs on every page. "Log in" becomes "Log out" while
       someone is logged in. Logging out is just a link to
       login.html?logout=1, which works on any page.
       ===================================================== */
    if (params.get("logout") === "1") {
        removeData("citydriveUser");
        // Remove "?logout=1" from the address bar, so the page
        // can be refreshed or bookmarked without logging out again.
        window.history.replaceState(null, "", window.location.pathname);
    }

    if (getUser()) {
        $(".nav-login")
            .text("Log out")
            .attr("href", "login.html?logout=1");
    }


    /* =====================================================
       3. FORM VALIDATION
       One set of rules for every form. The rules come from
       the HTML attributes (required, type="email", min,
       minlength), so the HTML stays the single source of
       truth.
       ===================================================== */

    // Only fields with a rule are checked. Plain drop-downs
    // like "Vehicle type" always have a value, so giving them
    // a green tick would just be noise.
    var CHECKED_FIELDS = "[required], [type=email], [type=date], [minlength]";

    // Label text without the "*", e.g. "full name"
    function getLabelText($field) {
        var text = $('label[for="' + $field.attr("id") + '"]').text();
        return $.trim(text.replace("*", "")).toLowerCase();
    }

    // Returns an error message, or "" if the field is fine
    function getErrorMessage($field) {
        var value = $.trim($field.val());
        var type = $field.attr("type");

        // A checkbox always has a value ("on"), so check
        // whether it is ticked instead.
        if (type === "checkbox") {
            if ($field.prop("required") && !$field.prop("checked")) {
                return "Please tick this box to continue.";
            }
            return "";
        }

        if ($field.prop("required") && value === "") {
            if ($field.is("select")) {
                return "Please choose your " + getLabelText($field) + ".";
            }
            // "Please enter your confirm password" reads badly
            if ($field.attr("data-match")) {
                return "Please type your password again.";
            }
            return "Please enter your " + getLabelText($field) + ".";
        }

        // Optional and empty: nothing else to check
        if (value === "") {
            return "";
        }

        // Simple pattern: text, @, text, dot, text.
        // A server would still need to check it properly.
        if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            return "Please enter a valid email address, like name@example.com.";
        }

        // Dates in YYYY-MM-DD form can be compared as text
        if (type === "date" && $field.attr("min") && value < $field.attr("min")) {
            return "Please choose today or a later date.";
        }

        var minLength = $field.attr("minlength");
        if (minLength && value.length < Number(minLength)) {
            return "Must be at least " + minLength + " characters.";
        }

        // data-match="otherId": this field must equal that one
        // (used for "Confirm password").
        var matchId = $field.attr("data-match");
        if (matchId && value !== $.trim($("#" + matchId).val())) {
            return "The passwords do not match.";
        }

        return "";
    }

    // Shows the result: message under the field, red or green
    // border, and aria-invalid for screen readers.
    function showFieldState($field) {
        var message = getErrorMessage($field);
        var isEmptyOptional = !$field.prop("required") && $.trim($field.val()) === "";

        $("#" + $field.attr("id") + "Error").text(message);
        $field.toggleClass("is-invalid", message !== "");
        // No green tick on an empty optional field
        $field.toggleClass("is-valid", message === "" && !isEmptyOptional);
        $field.attr("aria-invalid", message !== "" ? "true" : "false");

        return message === "";
    }

    // Checks every field in a form. Returns the number of
    // errors and moves focus to the first wrong field.
    function validateForm($form) {
        var $fields = $form.find(CHECKED_FIELDS);
        var errors = 0;

        $fields.each(function () {
            if (!showFieldState($(this))) {
                errors++;
            }
        });

        if (errors > 0) {
            $form.find(".is-invalid").first().trigger("focus");
        }
        return errors;
    }

    // Check a field when the user leaves it (blur), and
    // re-check while they type if it is already marked wrong,
    // so the red message disappears as soon as it is fixed.
    // Errors are not shown while typing for the first time,
    // which would feel like being told off too early.
    $("form[novalidate]").on("blur change", CHECKED_FIELDS, function () {
        showFieldState($(this));
    });

    $("form[novalidate]").on("input", ".is-invalid", function () {
        showFieldState($(this));
    });


    /* =====================================================
       4. FIND A CAR: SEARCH FILTER
       ===================================================== */
    var $searchForm = $("#searchForm");

    if ($searchForm.length) {
        var $cars = $("#vehicleList .car-card");

        // Fill in the last search, if there was one
        var lastSearch = loadData("citydriveSearch");
        if (lastSearch) {
            $("#location").val(lastSearch.location);
            $("#pickup").val(lastSearch.date);
        }

        $searchForm.on("submit", function (event) {
            event.preventDefault(); // stay on this page

            if (validateForm($searchForm) > 0) {
                return;
            }

            var type = $("#vehicleType").val();
            var transmission = $("#transmission").val();
            var location = $("#location").val();
            var date = $("#pickup").val();
            var shown = 0;

            $cars.each(function () {
                var $car = $(this);
                // A car may list several gearboxes, e.g.
                // "manual automatic", so split into a list.
                var gearboxes = $car.attr("data-transmission").split(" ");
                var typeMatches = type === "all" || $car.attr("data-type") === type;
                var gearMatches = transmission === "any" || gearboxes.indexOf(transmission) !== -1;
                var matches = typeMatches && gearMatches;

                // The hidden attribute removes the card for
                // everyone, including screen reader users.
                $car.prop("hidden", !matches);
                if (matches) {
                    shown++;
                }
            });

            // Location and date do not filter (every car is
            // offered everywhere) - they are remembered and
            // used to pre-fill the booking form.
            saveData("citydriveSearch", { location: location, date: date });

            $("#noResults").prop("hidden", shown > 0);

            var message = shown + (shown === 1 ? " vehicle" : " vehicles") + " available at " + location;
            if (date) {
                message += " on " + formatDate(date);
            }
            $("#resultsMessage").text(shown > 0 ? message + "." : "No vehicles match your search.");
        });

        // "Show all vehicles" button (type="reset")
        $searchForm.on("reset", function () {
            $cars.prop("hidden", false);
            $("#noResults").prop("hidden", true);
            $searchForm.find(".is-valid, .is-invalid").removeClass("is-valid is-invalid");
            $searchForm.find(".field-error").text("");
            $("#resultsMessage").text("Showing all " + $cars.length + " vehicles.");
        });
    }


    /* =====================================================
       5. VEHICLE DETAILS: fill page from ?car=
       All car data lives in one object, so one HTML page can
       show any car. Adding a car = adding one entry here.
       ===================================================== */
    var VEHICLES = {
        compact: {
            name: "City Compact",
            intro: "A quiet electric hatchback that is cheap to run and easy to park in busy city streets.",
            category: "Compact",
            img: "compact-car.jpg",
            alt: "White compact hatchback rental car",
            seats: "5 passengers",
            transmission: "Automatic",
            fuel: "Electric",
            luggage: "2 medium bags",
            rate: "NRs 4,500"
        },
        suv: {
            name: "Urban SUV",
            intro: "A spacious hybrid SUV for city driving and longer journeys.",
            category: "SUV",
            img: "suv.jpg",
            alt: "Black SUV driving on a mountain road below snow-covered peaks",
            seats: "5 passengers",
            transmission: "Automatic",
            fuel: "Hybrid",
            luggage: "3 large bags",
            rate: "NRs 8,500"
        },
        family: {
            name: "Family Vehicle",
            intro: "A 12-seat Toyota HiAce van with plenty of luggage space for families and groups.",
            category: "Family",
            img: "family-car.jpg",
            alt: "White Toyota HiAce passenger van",
            seats: "12 passengers",
            transmission: "Manual",
            fuel: "Diesel",
            luggage: "6 large bags",
            rate: "NRs 10,500"
        },
        premium: {
            name: "Premium Fortuner",
            intro: "A comfortable 7-seat Toyota Fortuner for business trips and long journeys in style.",
            category: "Premium SUV",
            img: "business-car.jpg",
            alt: "White Toyota Fortuner SUV parked beside a waterfall",
            seats: "7 passengers",
            transmission: "Automatic",
            fuel: "Diesel",
            luggage: "4 large bags",
            rate: "NRs 14,000"
        },
        offroad: {
            name: "Mountain Jeep",
            intro: "A tough 4x4 jeep with a roof rack, built for rough mountain roads and trekking trips.",
            category: "4x4 Off-road",
            img: "road-trip.jpg",
            alt: "Silver 4x4 jeep with luggage on the roof on a mountain track below snowy peaks",
            seats: "9 passengers",
            transmission: "Manual",
            fuel: "Diesel",
            luggage: "Roof rack + 4 bags",
            rate: "NRs 12,000"
        }
    };

    if ($("#vehicleDetails").length) {
        var requested = params.get("car");
        // hasOwnProperty avoids matching built-in names
        // such as ?car=toString
        var key = VEHICLES.hasOwnProperty(requested) ? requested : "suv";
        var vehicle = VEHICLES[key];

        // Tell the user if the address asked for a car we
        // do not have, instead of silently showing another.
        if (requested && key !== requested) {
            $("#vNotice").prop("hidden", false);
        }

        document.title = vehicle.name + " | CityDrive Nepal";
        $("#vName, #crumbName").text(vehicle.name);
        $("#vIntro").text(vehicle.intro);
        $("#vImg").attr({ src: "images/" + vehicle.img, alt: vehicle.alt });
        $("#vCategory").text(vehicle.category);
        $("#vSeats").text(vehicle.seats);
        $("#vTransmission").text(vehicle.transmission);
        $("#vFuel").text(vehicle.fuel);
        $("#vLuggage").text(vehicle.luggage);
        // .html() is safe here only because the text comes
        // from our own VEHICLES object, never from the user.
        $("#vRate").html(vehicle.rate + " <span>per day</span>");

        // Only logged-in users can book, so guests are sent to
        // the login page first, then on to the booking form.
        var bookingPage = "contact.html?car=" + key;
        if (getUser()) {
            $("#vBook").attr("href", bookingPage);
        } else {
            $("#vBook")
                .text("Log in to book")
                .attr("href", "login.html?next=" + encodeURIComponent(bookingPage));
        }
    }


    /* =====================================================
       6. CONTACT: BOOKING FORM
       ===================================================== */
    var $bookingForm = $("#bookingForm");

    // Two hotels for every pickup location. The key must
    // match the <option> text in the form exactly.
    // km = distance from the pickup point, price = NRs per night.
    // Demo data: the hotel names are invented for this project.
    var HOTELS = {
        "Tribhuvan International Airport, Kathmandu": [
            { name: "Airport Gateway Hotel", km: 0.8, price: 7500 },
            { name: "Sinamangal Garden Inn", km: 1.5, price: 4200 }
        ],
        "Pokhara International Airport": [
            { name: "Airport Lodge Pokhara", km: 0.6, price: 3500 },
            { name: "Phewa View Hotel", km: 2.5, price: 6800 }
        ],
        "Bharatpur Airport, Chitwan": [
            { name: "Narayani City Hotel", km: 1.8, price: 4000 },
            { name: "Chitwan Jungle Retreat", km: 12, price: 9500 }
        ],
        "Gautam Buddha Airport, Bhairahawa": [
            { name: "Siddhartha Travellers Inn", km: 2.2, price: 3500 },
            { name: "Lumbini Peace Hotel", km: 18, price: 6000 }
        ],
        "Biratnagar Airport": [
            { name: "Biratnagar Rest House", km: 1.2, price: 3000 },
            { name: "Koshi Business Hotel", km: 3, price: 5500 }
        ],
        "Nepalgunj Airport": [
            { name: "Terai Comfort Inn", km: 2, price: 3200 },
            { name: "Bheri Plaza Hotel", km: 4.5, price: 5000 }
        ],
        "Janakpur Airport": [
            { name: "Janaki Temple Guest House", km: 2.8, price: 3000 },
            { name: "Mithila Heritage Hotel", km: 3.5, price: 4800 }
        ],
        "Dhangadhi Airport": [
            { name: "Kailali Garden Lodge", km: 1, price: 2800 },
            { name: "Far West Grand Hotel", km: 2, price: 5200 }
        ],
        "Thamel, Kathmandu": [
            { name: "Thamel Courtyard Hotel", km: 0.3, price: 5500 },
            { name: "Himalayan Backpackers Lodge", km: 0.4, price: 2500 }
        ],
        "Boudhanath, Kathmandu": [
            { name: "Stupa View Guest House", km: 0.2, price: 3800 },
            { name: "Boudha Lotus Hotel", km: 0.7, price: 6000 }
        ],
        "Swayambhunath, Kathmandu": [
            { name: "Hilltop Temple Lodge", km: 0.4, price: 3200 },
            { name: "Swayambhu Valley Hotel", km: 1.1, price: 5800 }
        ],
        "Patan Durbar Square, Lalitpur": [
            { name: "Patan Heritage Inn", km: 0.3, price: 6500 },
            { name: "Lalitpur Courtyard Hotel", km: 1, price: 4500 }
        ],
        "Bhaktapur Durbar Square, Bhaktapur": [
            { name: "Durbar Square Courtyard Lodge", km: 0.2, price: 3000 },
            { name: "Pottery Square Inn", km: 0.4, price: 4000 }
        ],
        "Lakeside, Pokhara": [
            { name: "Lakeside Sunset Hotel", km: 0.3, price: 6500 },
            { name: "Fewa Backpackers Inn", km: 0.6, price: 2800 }
        ],
        "Damside, Pokhara": [
            { name: "Damside Mountain View Hotel", km: 0.2, price: 5000 },
            { name: "Pardi Garden Lodge", km: 0.8, price: 3200 }
        ]
    };

    // 6500 -> "NRs 6,500"
    function formatPrice(amount) {
        return "NRs " + amount.toLocaleString("en-US");
    }

    if ($bookingForm.length) {
        // Pre-select the car chosen on the details page
        if (VEHICLES.hasOwnProperty(params.get("car"))) {
            $("#vehicle").val(params.get("car"));
        }

        // Only logged-in users can book. Guests see the
        // "Please log in to book" panel instead of the form.
        var bookingUser = getUser();
        if (bookingUser) {
            $("#name").val(bookingUser.name);
            $("#email").val(bookingUser.email);
            $("#bookingAs")
                .text("Booking as " + bookingUser.name + " (" + bookingUser.email + ").")
                .prop("hidden", false);
        } else {
            // Come back to this page, with the same car, after
            // logging in
            var thisPage = "contact.html";
            if (VEHICLES.hasOwnProperty(params.get("car"))) {
                thisPage += "?car=" + params.get("car");
            }
            var loginLink = "login.html?next=" + encodeURIComponent(thisPage);
            $("#loginToBook").attr("href", loginLink);
            $("#signupToBook").attr("href", loginLink + "#signup");

            $("#loginRequired").prop("hidden", false);
            $bookingForm.prop("hidden", true);
            $("#requiredNote").prop("hidden", true);
        }

        // Pre-fill location and date from the car search
        var search = loadData("citydriveSearch");
        if (search) {
            $("#pickupLocation").val(search.location);
            if (search.date && search.date >= todayString()) {
                $("#rentalDate").val(search.date);
            }
        }

        // Builds one radio-button choice. Everything goes in
        // with .text(), the same safe habit as elsewhere.
        function makeHotelChoice(value, title, details, price) {
            var $input = $("<input>").attr({ type: "radio", name: "hotel", value: value });
            var $info = $("<span>").addClass("hotel-info")
                .append($("<strong>").text(title))
                .append($("<span>").text(details));
            var $choice = $("<label>").addClass("hotel-option").append($input, $info);
            if (price) {
                $choice.append($("<span>").addClass("hotel-price").text(price));
            }
            return $choice;
        }

        // Shows "No hotel" plus the 2 hotels for a location.
        // Runs on page load and whenever the location changes.
        function showHotels() {
            var location = $("#pickupLocation").val();
            var hotels = HOTELS[location];
            var $options = $("#hotelOptions").empty();

            $("#nightsGroup").prop("hidden", true);

            if (!hotels) {
                $("#hotelHint").text("Choose a pickup location first to see 2 hotels nearby.");
                return;
            }

            $("#hotelHint").text("Hotels near " + location + ". Optional: you can rent the car without one.");

            // "No hotel" is ticked by default, so nobody buys
            // a hotel by accident.
            $options.append(makeHotelChoice("none", "No hotel, thanks", "Car only"));
            $.each(hotels, function (index, hotel) {
                $options.append(makeHotelChoice(
                    index,
                    hotel.name,
                    hotel.km + " km from " + location,
                    formatPrice(hotel.price) + " / night"
                ));
            });
            $options.find('input[value="none"]').prop("checked", true);
        }

        // Returns the chosen hotel object, or null for "No hotel"
        function getChosenHotel() {
            var choice = $('input[name="hotel"]:checked').val();
            var hotels = HOTELS[$("#pickupLocation").val()];
            if (!hotels || choice === undefined || choice === "none") {
                return null;
            }
            return hotels[Number(choice)];
        }

        // Shows the nights box and the estimated cost when a
        // hotel is chosen, and hides it for "No hotel".
        function updateHotelCost() {
            var hotel = getChosenHotel();
            $("#nightsGroup").prop("hidden", hotel === null);
            if (hotel) {
                var nights = Number($("#hotelNights").val());
                $("#hotelCost").text(
                    "Estimated hotel cost: " + formatPrice(hotel.price * nights) +
                    " (" + nights + (nights === 1 ? " night" : " nights") + ")"
                );
            }
        }

        showHotels();
        $("#pickupLocation").on("change", showHotels);
        // The radio buttons are created later by showHotels(),
        // so the event is attached to their parent instead
        // (event delegation).
        $("#hotelOptions").on("change", 'input[name="hotel"]', updateHotelCost);
        $("#hotelNights").on("change", updateHotelCost);

        $bookingForm.on("submit", function (event) {
            // Stop the normal submit: there is no server to
            // receive the data on a static website.
            event.preventDefault();

            // Check again on submit, in case the user logged
            // out in another page of this tab meanwhile.
            if (!getUser()) {
                window.location.href = "login.html?next=contact.html";
                return;
            }

            var $message = $("#bookingMessage");
            var errors = validateForm($bookingForm);

            if (errors > 0) {
                $message
                    .text("Please correct the " + errors + (errors === 1 ? " highlighted field." : " highlighted fields."))
                    .attr("class", "form-message is-error");
                return;
            }

            // The hotel is saved with its nights, or null
            var hotel = getChosenHotel();
            var hotelBooking = null;
            if (hotel) {
                hotelBooking = {
                    name: hotel.name,
                    km: hotel.km,
                    price: hotel.price,
                    nights: Number($("#hotelNights").val())
                };
            }

            // Save the details in this tab only, instead of
            // putting them in the URL (the old method="get").
            saveData("citydriveBooking", {
                name: $.trim($("#name").val()),
                email: $.trim($("#email").val()),
                location: $("#pickupLocation").val(),
                date: $("#rentalDate").val(),
                vehicle: $("#vehicle option:selected").text(),
                hotel: hotelBooking
            });

            window.location.href = "thankyou.html";
        });
    }


    /* =====================================================
       7. THANK YOU PAGE
       ===================================================== */
    if ($("#thanksName").length) {
        var booking = loadData("citydriveBooking");

        if (booking) {
            // .text() (not .html()) so anything the user typed
            // is shown as plain text and can never run as code.
            var firstName = booking.name.split(" ")[0];
            $("#thanksName").text(", " + firstName);
            $("#sumVehicle").text(booking.vehicle);
            $("#sumLocation").text(booking.location);
            $("#sumDate").text(formatDate(booking.date));
            $("#sumEmail").text(booking.email);

            // Hotel rows only appear if a hotel was chosen
            if (booking.hotel) {
                var stay = booking.hotel;
                $("#sumHotel").text(stay.name + " (" + stay.km + " km from pickup)");
                $("#sumHotelCost").text(
                    formatPrice(stay.price * stay.nights) + " for " + stay.nights +
                    (stay.nights === 1 ? " night" : " nights")
                );
                $("#sumHotelRow, #sumHotelCostRow").prop("hidden", false);
            }

            $("#bookingSummary").prop("hidden", false);
        }
    }


    /* =====================================================
       7b. WEATHER FORECAST (thank-you page)
       Uses Open-Meteo (open-meteo.com): a free weather
       service that needs no account or API key, so it works
       from a static website. Only the coordinates of the
       pickup town are sent - never the customer's details.
       ===================================================== */

    // Latitude and longitude of each town. A pickup location
    // is matched by the town name it contains, e.g.
    // "Lakeside, Pokhara" -> Pokhara.
    var PLACES = {
        "Kathmandu": [27.7172, 85.3240],
        "Lalitpur": [27.6644, 85.3188],
        "Bhaktapur": [27.6710, 85.4298],
        "Pokhara": [28.2096, 83.9856],
        "Bharatpur": [27.6833, 84.4333],
        "Bhairahawa": [27.5057, 83.4163],
        "Biratnagar": [26.4525, 87.2718],
        "Nepalgunj": [28.0500, 81.6167],
        "Janakpur": [26.7288, 85.9263],
        "Dhangadhi": [28.6833, 80.6000]
    };

    // Open-Meteo forecasts up to 16 days ahead (today + 15)
    var FORECAST_DAYS = 16;
    // How many days we show, starting on the pickup day
    var DAYS_TO_SHOW = 5;

    // "2026-12-24" plus 3 days -> "2026-12-27"
    function addDays(dateString, days) {
        var date = new Date(dateString + "T00:00:00");
        date.setDate(date.getDate() + days);
        var month = String(date.getMonth() + 1).padStart(2, "0");
        var day = String(date.getDate()).padStart(2, "0");
        return date.getFullYear() + "-" + month + "-" + day;
    }

    // Turns a weather code into words and an icon. The codes
    // are an international standard (WMO) that Open-Meteo uses.
    function describeWeather(code) {
        if (code === 0) {
            return { text: "Clear sky", icon: "☀️" };
        }
        if (code <= 2) {
            return { text: "Partly cloudy", icon: "⛅" };
        }
        if (code === 3) {
            return { text: "Cloudy", icon: "☁️" };
        }
        if (code === 45 || code === 48) {
            return { text: "Fog", icon: "🌫️" };
        }
        if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
            return { text: "Snow", icon: "❄️" };
        }
        if (code >= 95) {
            return { text: "Thunderstorm", icon: "⛈️" };
        }
        // Everything left (51-67, 80-82) is drizzle, rain or showers
        return { text: "Rain", icon: "🌧️" };
    }

    function showForecast(location, pickupDate) {
        // Find the town inside the location name
        var town = null;
        $.each(PLACES, function (name) {
            if (location.indexOf(name) !== -1) {
                town = name;
                return false; // stop the loop
            }
        });
        if (!town) {
            return; // unknown place: show nothing
        }

        $("#weatherCard").prop("hidden", false);

        // If the pickup is too far away to forecast, show the
        // weather from today instead and say so honestly.
        var today = todayString();
        var lastDay = addDays(today, FORECAST_DAYS - 1);
        var startDate = pickupDate;

        if (pickupDate > lastDay || pickupDate < today) {
            startDate = today;
            $("#weatherIntro").text("Your pickup date is too far ahead for a forecast, so this is the weather in " + town + " for the next few days (highs and lows in °C). Check again closer to your trip.");
        } else {
            $("#weatherIntro").text("The forecast for " + town + " from your pickup day. Highs and lows in °C.");
        }

        var endDate = addDays(startDate, DAYS_TO_SHOW - 1);
        if (endDate > lastDay) {
            endDate = lastDay;
        }

        $.ajax({
            url: "https://api.open-meteo.com/v1/forecast",
            dataType: "json",
            timeout: 8000, // give up after 8 seconds
            data: {
                latitude: PLACES[town][0],
                longitude: PLACES[town][1],
                daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
                timezone: "Asia/Kathmandu",
                start_date: startDate,
                end_date: endDate
            }
        })
            .done(function (data) {
                buildForecast(data.daily, pickupDate);
            })
            .fail(function () {
                // No internet, or the service is down: the rest
                // of the page still works.
                $("#weatherStatus").text("Sorry, the forecast could not be loaded right now. Please try again later.");
            });
    }

    // data.daily holds one list per value, e.g.
    // data.daily.time = ["2026-12-24", "2026-12-25", ...]
    function buildForecast(daily, pickupDate) {
        var $list = $("#forecastList");
        var badDays = 0;

        $.each(daily.time, function (i, date) {
            var weather = describeWeather(daily.weather_code[i]);
            // The service sends null when it has no rain figure
            var rain = daily.precipitation_probability_max[i];
            var rainText = rain === null ? "Rain: no data" : "Rain " + rain + "%";

            var dayName = new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short"
            });

            // Elements are built with .text(), so the data
            // from the service can never run as code.
            var $day = $("<li>").addClass("forecast-day");
            if (date === pickupDate) {
                $day.addClass("is-pickup");
                $day.append($("<span>").addClass("forecast-label").text("Pickup day"));
            }
            $day.append($("<span>").addClass("forecast-date").text(dayName));
            // aria-hidden: the icon is decoration, the words say it
            $day.append($("<span>").addClass("forecast-icon").attr("aria-hidden", "true").text(weather.icon));
            $day.append($("<span>").addClass("forecast-text").text(weather.text));
            $day.append($("<span>").addClass("forecast-temp").text(
                Math.round(daily.temperature_2m_max[i]) + "° / " +
                Math.round(daily.temperature_2m_min[i]) + "°"
            ));
            $day.append($("<span>").addClass("forecast-rain").text(rainText));
            $list.append($day);

            // Count days that make driving harder
            var isRisky = ["Fog", "Rain", "Snow", "Thunderstorm"].indexOf(weather.text) !== -1;
            if (isRisky || rain >= 50) {
                badDays++;
            }
        });

        $("#weatherStatus").text("").prop("hidden", true);

        // A short driving tip that matches the weather
        var tip = badDays > 0
            ? "Rain, fog or snow is expected on some days. Allow extra time, use your headlights and drive slowly on hill and mountain roads."
            : "Good driving weather is expected. Carry water and sunglasses on long trips.";
        $("#weatherTip").text(tip).prop("hidden", false);
    }

    // Start here, after PLACES has been filled in above.
    // (Calling it earlier, from section 7, would run before
    // the PLACES line and find no towns.)
    if ($("#weatherCard").length) {
        var trip = loadData("citydriveBooking");
        if (trip) {
            showForecast(trip.location, trip.date);
        }
    }


    /* =====================================================
       8. DEMO LOGIN AND SIGN UP
       Front-end only. A real site needs a server that
       creates the account and checks the password over
       HTTPS. Passwords are never saved here.
       ===================================================== */
    var $loginForm = $("#loginForm");
    var $signupForm = $("#signupForm");

    if ($loginForm.length) {

        // Show / hide password. Each button's aria-controls
        // names its own field, so one handler works for both
        // forms. aria-pressed tells screen readers whether
        // the toggle is currently on.
        $(".show-password").on("click", function () {
            var $field = $("#" + $(this).attr("aria-controls"));
            var isHidden = $field.attr("type") === "password";
            $field.attr("type", isHidden ? "text" : "password");
            $(this)
                .text(isHidden ? "Hide" : "Show")
                .attr("aria-pressed", isHidden ? "true" : "false");
        });

        // Shows one form and hides the other. "hidden" also
        // hides the form from screen readers and the Tab key.
        function showPanel(name) {
            var isSignup = name === "signup";
            $("#loginPanel").prop("hidden", isSignup);
            $("#signupPanel").prop("hidden", !isSignup);
            $("#showLogin").attr("aria-pressed", isSignup ? "false" : "true");
            $("#showSignup").attr("aria-pressed", isSignup ? "true" : "false");
        }

        $("#showLogin").on("click", function () {
            showPanel("login");
        });

        $("#showSignup").on("click", function () {
            showPanel("signup");
        });

        // The text links under each form do the same, then
        // move focus to the first field so keyboard users
        // land in the right place.
        $(".js-show-signup").on("click", function (event) {
            event.preventDefault();
            showPanel("signup");
            $("#signupName").trigger("focus");
        });

        $(".js-show-login").on("click", function (event) {
            event.preventDefault();
            showPanel("login");
            $("#loginEmail").trigger("focus");
        });

        // login.html#signup opens straight on the sign-up form
        if (window.location.hash === "#signup") {
            showPanel("signup");
        }

        // Where to go after logging in (only our own pages)
        var nextPage = params.get("next");
        if (nextPage && isSafeNext(nextPage)) {
            $("#loginNext").prop("hidden", false);
        } else {
            nextPage = null;
        }

        // Tell the user what happened when they arrive here
        if (params.get("logout") === "1") {
            $("#loginMessage")
                .text("You have logged out.")
                .attr("class", "form-message is-success");
        } else if (getUser()) {
            $("#loginMessage")
                .text("You are logged in as " + getUser().name + ".")
                .attr("class", "form-message is-success");
        }

        // When the password changes, re-check "Confirm
        // password" if it has already been filled in.
        $("#signupPassword").on("input", function () {
            var $confirm = $("#signupConfirm");
            if ($confirm.val() !== "") {
                showFieldState($confirm);
            }
        });

        $signupForm.on("submit", function (event) {
            event.preventDefault();
            var $message = $("#signupMessage");

            if (validateForm($signupForm) > 0) {
                $message.text("").attr("class", "form-message");
                return;
            }

            // Only the name and email are kept, never the
            // password: storing passwords in the browser is
            // unsafe. A real site sends them to a server.
            var email = $.trim($("#signupEmail").val());
            saveData("citydriveAccount", {
                name: $.trim($("#signupName").val()),
                email: email
            });

            this.reset();
            $signupForm.find(".is-valid").removeClass("is-valid");
            $message.text("").attr("class", "form-message");

            // Go to the login form with the email filled in
            showPanel("login");
            $("#loginEmail").val(email);
            $("#loginMessage")
                .text("Account created (demo). Please log in with your new password.")
                .attr("class", "form-message is-success");
            $("#loginPassword").trigger("focus");
        });

        $loginForm.on("submit", function (event) {
            event.preventDefault();
            var $message = $("#loginMessage");

            if (validateForm($loginForm) > 0) {
                $message.text("").attr("class", "form-message");
                return;
            }

            // Use the name from sign-up if this email signed
            // up in this tab; otherwise the part before the @.
            var email = $.trim($("#loginEmail").val());
            var account = loadData("citydriveAccount");
            var userName = email.split("@")[0];
            if (account && account.email.toLowerCase() === email.toLowerCase()) {
                userName = account.name;
            }

            // Remember who is logged in (for this tab only).
            // The booking form checks this before it can be used.
            saveData("citydriveUser", { name: userName, email: email });

            // Sent here from the booking form? Go straight back.
            if (nextPage) {
                window.location.href = nextPage;
                return;
            }

            $message
                .text("Demo login successful. Welcome back, " + userName + "! You can now book a car.")
                .attr("class", "form-message is-success");
            $(".nav-login")
                .text("Log out")
                .attr("href", "login.html?logout=1");

            // Clear the form and its green ticks
            this.reset();
            $loginForm.find(".is-valid").removeClass("is-valid");
        });
    }


    /* =====================================================
       9. 3D TILT EFFECT ON PHOTOS
       The photo leans towards the mouse pointer. JavaScript
       only works out the angles; the CSS (.tilt in
       style.css) does the actual 3D transform.
       ===================================================== */

    // The largest tilt in degrees. Small angles look classy,
    // big angles look like a toy.
    var MAX_TILT = 10;

    // Only run on devices with a mouse, and only if the user
    // has not asked their system to reduce motion.
    var canTilt = window.matchMedia(
        "(hover: hover) and (prefers-reduced-motion: no-preference)"
    ).matches;

    if (canTilt) {
        $(".tilt").on("mousemove", function (event) {
            // Size and position of the photo on the screen
            var box = this.getBoundingClientRect();

            // Mouse position inside the photo, from 0 (left/top)
            // to 1 (right/bottom). Subtracting 0.5 makes the
            // centre 0, so the range becomes -0.5 to +0.5.
            var x = (event.clientX - box.left) / box.width - 0.5;
            var y = (event.clientY - box.top) / box.height - 0.5;

            // Multiplying by 2 turns -0.5..+0.5 into -1..+1.
            // rotateY turns left/right, rotateX turns up/down.
            // rotateX is negative so the top edge leans away
            // when the mouse is near the top.
            var tiltY = x * 2 * MAX_TILT;
            var tiltX = -y * 2 * MAX_TILT;

            // Give the angles to the CSS variables
            this.style.setProperty("--tilt-x", tiltX + "deg");
            this.style.setProperty("--tilt-y", tiltY + "deg");
        });

        // When the mouse leaves, remove the angles. The CSS
        // transition then lets the photo settle back flat.
        $(".tilt").on("mouseleave", function () {
            this.style.removeProperty("--tilt-x");
            this.style.removeProperty("--tilt-y");
        });
    }
});
