import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const existingCount = await prisma.user.count();
  if (existingCount > 0 && !process.argv.includes("--force")) {
    console.log("数据库已存在用户数据，跳过演示数据填充。如需重置请加 --force 参数。");
    return;
  }

  if (process.argv.includes("--force")) {
    await prisma.memory.deleteMany();
    await prisma.secretGiftPlan.deleteMany();
    await prisma.sharedItem.deleteMany();
    await prisma.importantDate.deleteMany();
    await prisma.wish.deleteMany();
    await prisma.uploadedAsset.deleteMany();
    await prisma.user.deleteMany();
    await prisma.coupleSpace.deleteMany();
  }

  const passwordHash = await bcrypt.hash("wishday2026", 10);

  const space = await prisma.coupleSpace.create({
    data: {
      name: "阿言与小满的小世界",
      inviteCode: "WISH2026",
      anniversaryDate: "2023-05-20",
      loveDate: "2020-09-12",
    },
  });

  const ayan = await prisma.user.create({
    data: {
      username: "ayan",
      passwordHash,
      nickname: "阿言",
      avatarUrl: "/avatars/warm-tea.svg",
      birthday: "1995-04-18",
      bio: "在阳台研究手冲和胶片，想把家里每一处都布置得更有温度",
      spaceId: space.id,
    },
  });

  const xiaoman = await prisma.user.create({
    data: {
      username: "xiaoman",
      passwordHash,
      nickname: "小满",
      avatarUrl: "/avatars/warm-sun.svg",
      birthday: "1996-12-28",
      bio: "喜欢柔软的羊绒、淡淡桂花香，和随时记下心动小物",
      spaceId: space.id,
    },
  });

  // 重要日期
  const xiaomanBday = await prisma.importantDate.create({
    data: {
      spaceId: space.id,
      creatorId: ayan.id,
      title: "小满的生日",
      dateStr: "1996-12-28",
      type: "BIRTHDAY",
      isRecurring: true,
      relatedUserId: xiaoman.id,
      budgetHint: 1500,
      notes: "想提前订一束洋桔梗和她喜欢的草莓奶油蛋糕",
    },
  });

  await prisma.importantDate.create({
    data: {
      spaceId: space.id,
      creatorId: xiaoman.id,
      title: "阿言的生日",
      dateStr: "1995-04-18",
      type: "BIRTHDAY",
      isRecurring: true,
      relatedUserId: ayan.id,
      budgetHint: 2500,
      notes: "春天适合带他去郊外短途露营",
    },
  });

  await prisma.importantDate.create({
    data: {
      spaceId: space.id,
      creatorId: ayan.id,
      title: "结婚纪念日",
      dateStr: "2023-05-20",
      type: "WEDDING",
      isRecurring: true,
      budgetHint: 2000,
      notes: "每年这天一起拍一张客厅合影",
    },
  });

  await prisma.importantDate.create({
    data: {
      spaceId: space.id,
      creatorId: xiaoman.id,
      title: "情人节",
      dateStr: "2026-02-14",
      type: "VALENTINE",
      isRecurring: true,
      budgetHint: 800,
      notes: "不用太贵重，挑一件日常一直想用的小礼物",
    },
  });

  await prisma.importantDate.create({
    data: {
      spaceId: space.id,
      creatorId: ayan.id,
      title: "恋爱纪念日",
      dateStr: "2020-09-12",
      type: "LOVE",
      isRecurring: true,
      budgetHint: 1000,
      notes: "第一次一起去吃街头糖水的那天",
    },
  });

  // 阿言的心愿
  const wishCamera = await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: ayan.id,
      title: "富士 X-M5 银黑复古旁轴微单相机",
      coverImage: "/demo/film-camera.jpg",
      images: JSON.stringify(["/demo/film-camera.jpg"]),
      priceMin: 5699,
      priceMax: 6499,
      links: JSON.stringify([
        { platform: "京东", url: "https://www.jd.com" },
        { platform: "淘宝", url: "https://www.taobao.com" },
      ]),
      category: "数码科技",
      desireLevel: "OBSESSED",
      needType: "GIFT",
      status: "WISHING",
      specs: "银黑配色 · 单机身或配 15-45 镜头",
      reason: "胶片模拟色彩特别温柔，出去旅行时想用来多拍我们的日常合影。",
      expectedDate: "2027-04-18",
      visibility: "PARTNER",
    },
  });

  await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: ayan.id,
      title: "Fellow Stagg EKG 磨砂白手冲温控咖啡壶",
      coverImage: "/demo/coffee-kettle.jpg",
      images: JSON.stringify(["/demo/coffee-kettle.jpg"]),
      priceMin: 1180,
      priceMax: 1290,
      links: JSON.stringify([
        { platform: "淘宝", url: "https://www.taobao.com" },
        { platform: "小红书", url: "https://www.xiaohongshu.com" },
      ]),
      category: "美食咖啡",
      desireLevel: "STRONG",
      needType: "UPGRADE",
      status: "WISHING",
      specs: "哑光暖白 + 胡桃木手柄 · 0.9L",
      reason: "现在那只旧壶控温不太准了，换这把每天早上做两杯手冲顺手很多。",
      visibility: "PARTNER",
    },
  });

  await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: ayan.id,
      title: "亚麻混纺居家宽松睡衣套装",
      priceMin: 268,
      links: JSON.stringify([{ platform: "淘宝", url: "https://www.taobao.com" }]),
      category: "服饰鞋包",
      desireLevel: "MODERATE",
      needType: "DAILY",
      status: "WISHING",
      specs: "深燕麦色 · L 码",
      reason: "旧睡衣领口有点松了，换一套透气的居家服。",
      visibility: "PARTNER",
    },
  });

  // 阿言的一条仅自己可见的心愿（用于检验隐私隔离）
  await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: ayan.id,
      title: "机械键盘客制化轴体试轴盒（仅自己草稿）",
      priceMin: 129,
      category: "数码科技",
      desireLevel: "SLIGHT",
      needType: "INSPO",
      status: "WISHING",
      reason: "先自己存着比价，不占伴侣的心愿视野。",
      visibility: "PRIVATE",
    },
  });

  // 小满的心愿
  const wishScarf = await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: xiaoman.id,
      title: "鄂尔多斯燕麦奶油色纯羊绒长围巾",
      coverImage: "/demo/cashmere-scarf.jpg",
      images: JSON.stringify(["/demo/cashmere-scarf.jpg"]),
      priceMin: 1190,
      priceMax: 1380,
      links: JSON.stringify([
        { platform: "京东", url: "https://www.jd.com" },
        { platform: "小红书", url: "https://www.xiaohongshu.com" },
      ]),
      category: "服饰鞋包",
      desireLevel: "OBSESSED",
      needType: "GIFT",
      status: "WISHING",
      specs: "燕麦奶油色 · 200x70cm 加厚款",
      reason: "冬天通勤风好大，试过朋友的羊绒围巾又轻又暖和，配米色大衣很好看。",
      expectedDate: "2026-12-28",
      visibility: "PARTNER",
    },
  });

  await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: xiaoman.id,
      title: "Diptyque 琥珀木质调香薰蜡烛 190g",
      coverImage: "/demo/scented-candle.jpg",
      images: JSON.stringify(["/demo/scented-candle.jpg"]),
      priceMin: 560,
      links: JSON.stringify([{ platform: "淘宝", url: "https://www.taobao.com" }]),
      category: "家居生活",
      desireLevel: "STRONG",
      needType: "UPGRADE",
      status: "WISHING",
      specs: "琥珀 Ambre · 190g 经典款",
      reason: "晚上泡完澡点上，淡淡暖木香特别治愈。",
      visibility: "PARTNER",
    },
  });

  await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: xiaoman.id,
      title: "日系玻璃密封杂粮咖啡豆储物罐 3件套",
      priceMin: 148,
      links: JSON.stringify([{ platform: "拼多多", url: "https://www.pinduoduo.com" }]),
      category: "日常小物",
      desireLevel: "MODERATE",
      needType: "DAILY",
      status: "WISHING",
      specs: "木盖 · 800ml x 3",
      reason: "把台面上的燕麦和坚果罐统一起来，厨房看起来更整洁。",
      visibility: "PARTNER",
    },
  });

  const wishTeaSet = await prisma.wish.create({
    data: {
      spaceId: space.id,
      ownerId: xiaoman.id,
      title: "景德镇手作粗陶桂花釉双人茶具礼盒",
      coverImage: "/demo/ceramic-tea-set.jpg",
      images: JSON.stringify(["/demo/ceramic-tea-set.jpg"]),
      priceMin: 380,
      category: "家居生活",
      desireLevel: "STRONG",
      needType: "GIFT",
      status: "FULFILLED",
      specs: "一壶两杯 + 竹制干泡茶盘",
      reason: "周末下午一起喝乌龙茶用。",
      visibility: "PARTNER",
      fulfilledAt: new Date("2026-09-12T12:00:00Z"),
    },
  });

  // 秘密送礼计划（双方严格隔离）
  // 阿言已经悄悄买好了小满的羊绒围巾，准备在 12月28日生日送出
  await prisma.secretGiftPlan.create({
    data: {
      spaceId: space.id,
      giverId: ayan.id,
      recipientId: xiaoman.id,
      targetWishId: wishScarf.id,
      giftTitle: "鄂尔多斯燕麦奶油色纯羊绒长围巾",
      giftImage: "/demo/cashmere-scarf.jpg",
      stage: "PURCHASED",
      plannedDate: "2026-12-28",
      actualPrice: 1249,
      purchaseChannel: "品牌官方旗舰店",
      purchaseUrl: "https://www.jd.com",
      occasionId: xiaomanBday.id,
      secretNote: "已经到货检查过手感很软，藏在书房最上层收纳箱里，生日当天配手写信送出。",
    },
  });

  // 小满悄悄收藏了阿言的复古相机作为明年生日送礼灵感
  await prisma.secretGiftPlan.create({
    data: {
      spaceId: space.id,
      giverId: xiaoman.id,
      recipientId: ayan.id,
      targetWishId: wishCamera.id,
      giftTitle: "富士 X-M5 银黑复古旁轴微单相机",
      giftImage: "/demo/film-camera.jpg",
      stage: "SAVED",
      plannedDate: "2027-04-18",
      secretNote: "每月偷偷往攒钱罐存 1200 元，争取他生日前拿下！",
    },
  });

  // 共同生活清单
  await prisma.sharedItem.createMany({
    data: [
      {
        spaceId: space.id,
        creatorId: ayan.id,
        title: "卧室极简云台便携投影仪",
        imageUrl: "/demo/projector-night.jpg",
        category: "家电焕新",
        estimatedBudget: 2499,
        priority: "DREAM",
        status: "SAVING",
        notes: "放床头白墙周末晚上躺着看老电影，选静音好一点的型号。",
      },
      {
        spaceId: space.id,
        creatorId: xiaoman.id,
        title: "玄关实木窄边换鞋凳（带鞋架）",
        category: "储物收纳",
        estimatedBudget: 460,
        priority: "URGENT",
        status: "PENDING",
        notes: "门后宽度只有 32cm，记得量好尺寸再下单。",
      },
      {
        spaceId: space.id,
        creatorId: xiaoman.id,
        title: "洗碗机亮碟软水盐与洗碗块半年装",
        category: "居家日用",
        estimatedBudget: 189,
        actualSpend: 176,
        priority: "NORMAL",
        status: "COMPLETED",
        completedAt: new Date("2026-11-28T10:00:00Z"),
        notes: "已囤好放阳台柜下层。",
      },
    ],
  });

  // 回忆时间线
  await prisma.memory.create({
    data: {
      spaceId: space.id,
      wishId: wishTeaSet.id,
      authorId: ayan.id,
      title: "景德镇手作粗陶桂花釉双人茶具礼盒",
      achievedDate: "2026-09-12",
      photos: JSON.stringify(["/demo/ceramic-tea-set.jpg"]),
      giverType: "PARTNER",
      giverName: "阿言",
      occasionTitle: "恋爱纪念日",
      message: "希望每个周末的下午，我们都有时间坐下来慢慢泡一壶茶。",
      reflection: "六周年快乐，粗陶的釉面在窗光下像秋天的桂花一样温柔。",
    },
  });

  await prisma.memory.create({
    data: {
      spaceId: space.id,
      authorId: xiaoman.id,
      title: "卧室第一盏琥珀暖木香薰蜡烛与灭烛剪",
      achievedDate: "2026-05-20",
      photos: JSON.stringify(["/demo/scented-candle.jpg"]),
      giverType: "TOGETHER",
      giverName: "我们一起",
      occasionTitle: "结婚纪念日",
      message: "以后周末晚上睡前点上它，整个卧室都是安稳的木质香气。",
      reflection: "一起逛家居店挑回家的第一组香薰仪式感小物。",
    },
  });

  console.log("演示数据填充完成！账号：ayan / xiaoman，默认密码：wishday2026");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
