export default async function (target, options, utility) {
    const { client } = utility;
    try {
        console.log(target)
        console.log(options)
        await client.refresh();
    } catch(error) {
        console.log(error)
    }
}