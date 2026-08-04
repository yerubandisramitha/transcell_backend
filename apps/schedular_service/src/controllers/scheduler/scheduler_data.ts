export let schedulars_arr = [
    {
        name: "Get Sample Status Records",
        code: "GET_SAMPLE_STATUS",
        description: "Fetch all sample statuses from third party API every 30 minutes",
        scheduling_time: {
            frequency_type: "MINUTE",
            time: 30,
            hours: [],
            weekdays: []
        },
        type: "function_Call",
        is_active: true
    }
];
