export default async function (target, options, utility) {
    const { client } = utility;
    try {
        client.setParam("page", target.value);
        await client.refresh();
    } catch(error) {
        console.log(error)
    }
}