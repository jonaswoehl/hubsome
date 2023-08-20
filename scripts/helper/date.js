export default function (method, value, options) {
    let date;
    switch (method) {
        case "new":
            switch (value) {
                case "now":
                    date = new Date();
                    break;
                case "last_month":
                    date = new Date();
                    date.setMonth(date.getMonth() - 1);
                    break;
                case "next_month":
                    date = new Date();
                    date.setMonth(date.getMonth() + 1);
                    break;
            }
            break;
    }
    return date
}