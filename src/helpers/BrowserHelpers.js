import moment from 'moment'
import 'moment/locale/vi'
import store from 'src/redux/store'
moment.locale('vi')

export const BrowserHelpers = {
  getOperatingSystem: app => {
    if (/windows phone/i.test(app)) {
      return 'Windows Phone'
    }

    if (/android/i.test(app)) {
      return 'Android'
    }
    if (/iPad|iPhone|iPod/.test(app)) {
      return 'iOS'
    }
    return ''
  },
  getRequestParams: (filters, config) => {
    let params = { ...filters }
    if (config) {
      const { auth } = store.getState()
      const { AmountExport } = {
        AmountExport: auth?.GlobalConfig?.Admin?.AmountExport
      }
      if (AmountExport && Number(AmountExport) > 0) {
        params.Ps = Number(AmountExport)
      }
      if (!AmountExport && config.Total < 1500) {
        params.Ps = 1500
      }
      params.Pi = 1
    }
    return params
  },
  getRequestParamsList: (filters, config) => {
    let params = { ...filters }
    if (config) {
      const { auth } = store.getState()

      const { AmountExport } = {
        AmountExport: auth?.GlobalConfig?.Admin?.AmountExport
      }
      if (AmountExport && Number(AmountExport) > 0) {
        params.Ps = Number(AmountExport)
      }

      if (!AmountExport && config.Total < 1500) {
        params.Ps = 1500
      }
      params.Pi = 1
    }
    if ('DateStart' in filters) {
      params.DateStart = filters.DateStart
        ? moment(filters.DateStart).format('DD/MM/yyyy')
        : null
      if (filters?.isSetTime) {
        params.DateStart = filters.DateStart
          ? moment(filters.DateStart).format('DD/MM/yyyy HH:mm')
          : null
      }
    }
    if ('DateEnd' in filters) {
      params.DateEnd = filters.DateEnd
        ? moment(filters.DateEnd).format('DD/MM/yyyy')
        : null
      if (filters?.isSetTime) {
        params.DateEnd = filters.DateEnd
          ? moment(filters.DateEnd).format('DD/MM/yyyy HH:mm')
          : null
      }
      if (filters?.DateEndTime) {
        params.DateEnd = filters.DateEnd
          ? moment(filters.DateEnd).format('DD/MM/yyyy HH:mm:ss')
          : null
      }
    }
    if ('Banknumber' in filters) {
      params.Banknumber = filters.Banknumber
        ? filters.Banknumber.map(x => x.value).toString()
        : ''
    }
    if ('From' in filters) {
      params.From = filters.From
        ? moment(filters.From).format('YYYY-MM-DD')
        : null
    }
    if ('To' in filters) {
      params.To = filters.To ? moment(filters.To).format('YYYY-MM-DD') : null
    }
    if ('DebtFrom' in filters) {
      params.DebtFrom = filters.DebtFrom
        ? moment(filters.DebtFrom).format('DD/MM/yyyy')
        : null
    }
    if ('StockIDs' in filters) {
      params.StockID = filters.StockIDs ? [filters.StockIDs] : []
      delete params.StockIDs
    }
    if ('DebtTo' in filters) {
      params.DebtTo = filters.DebtTo
        ? moment(filters.DebtTo).format('DD/MM/yyyy')
        : null
    }
    if ('Date' in filters) {
      params.DateStart = filters.Date
        ? moment(filters.Date).format('DD/MM/yyyy')
        : null
      params.DateEnd = filters.Date
        ? moment(filters.Date).format('DD/MM/yyyy')
        : null
      delete params.Date
    }
    if ('Mon' in filters) {
      params.Mon = filters.Mon ? moment(filters.Mon).format('MM/yyyy') : null
    }
    if ('AllServiceID' in filters) {
      params.AllServiceID = filters.AllServiceID
        ? filters.AllServiceID.value
        : ''
    }
    if ('ProdOrService' in filters) {
      params.ProdOrService = filters.ProdOrService
        ? filters.ProdOrService.value
        : ''
    }
    if ('StaffID' in filters) {
      if (filters.StaffID && Array.isArray(filters.StaffID)) {
        params.StaffID = filters.StaffID
          ? filters.StaffID.map(x => x.value).toString()
          : ''
      } else {
        params.StaffID = filters.StaffID ? filters.StaffID.value : ''
      }
    }
    if ('KpiType' in filters) {
      params.KpiType = filters.KpiType ? filters.KpiType.value : ''
    }
    if ('CategoriesId' in filters) {
      params.CategoriesId = filters.CategoriesId
        ? filters.CategoriesId.value
        : ''
    }
    if ('CategoriesTK' in filters) {
      params.CategoriesTK = filters.CategoriesTK
        ? filters.CategoriesTK.value
        : ''
    }
    if ('BrandId' in filters) {
      params.BrandId = filters.BrandId ? filters.BrandId.value : ''
    }
    if ('OnStocksType' in filters) {
      params.OnStocksType = filters.OnStocksType
        ? filters.OnStocksType.value
        : ''
    }
    if ('ProductId' in filters) {
      params.ProductId = filters.ProductId ? filters.ProductId.value : ''
    }
    if ('GroupCustomerID' in filters) {
      params.GroupCustomerID = filters.GroupCustomerID
        ? filters.GroupCustomerID.value
        : ''
    }
    if ('StatusMonetCard' in filters) {
      params.StatusMonetCard = filters.StatusMonetCard
        ? filters.StatusMonetCard.value
        : ''
    }
    if ('StatusWallet' in filters) {
      params.StatusWallet = filters.StatusWallet
        ? filters.StatusWallet.value
        : ''
    }
    if ('SourceName' in filters) {
      params.SourceName = filters.SourceName ? filters.SourceName.value : ''
    }
    if ('LevelUp' in filters) {
      params.LevelUp = filters.LevelUp ? filters.LevelUp.value : ''
    }
    if ('MemberID' in filters) {
      params.MemberID = filters.MemberID ? filters.MemberID.value : ''
    }
    if ('MoneyCardID' in filters) {
      params.MoneyCardID = filters.MoneyCardID ? filters.MoneyCardID.value : ''
    }
    if ('ServiceCardID' in filters) {
      params.ServiceCardID = filters.ServiceCardID
        ? filters.ServiceCardID.value
        : ''
    }
    if ('ten_nghiep_vu' in filters) {
      params.ten_nghiep_vu = filters.ten_nghiep_vu
        ? filters.ten_nghiep_vu.value
        : ''
    }
    if ('BrandOrderID' in filters) {
      params.BrandOrderID = filters.BrandOrderID
        ? filters.BrandOrderID.value
        : ''
    }
    if ('ProductOrderID' in filters) {
      params.ProductOrderID = filters.ProductOrderID
        ? filters.ProductOrderID.value
        : ''
    }
    if ('MemberIDs' in filters) {
      params.MemberIDs = filters.MemberIDs
        ? filters.MemberIDs.map(item => item.value).join(',')
        : ''
    }
    if ('Thu_khac' in filters) {
      params.Thu_khac = filters.Thu_khac
        ? filters.Thu_khac.map(item => item.value).join(',')
        : ''
    }
    if ('ProdIDs' in filters) {
      params.ProdIDs = filters.ProdIDs
        ? filters.ProdIDs.map(item => item.value).join(',')
        : ''
    }
    if ('TypeOrder' in filters) {
      params.TypeOrder = filters.TypeOrder
        ? filters.TypeOrder.map(item => item.value).join(',')
        : ''
    }
    if ('StarRating' in filters) {
      params.StarRating = filters.StarRating
        ? filters.StarRating.map(item => item.value).join(',')
        : ''
    }
    if ('TypeTT' in filters) {
      params.TypeTT = filters.TypeTT
        ? filters.TypeTT.map(item => item.value).join(',')
        : ''
    }
    if ('StatusTT' in filters) {
      params.StatusTT = filters.StatusTT
        ? filters.StatusTT.map(item => item.value).join(',')
        : ''
    }
    if ('Jobs' in filters) {
      params.Jobs = filters.Jobs ? filters.Jobs.value : ''
    }
    if ('ProvincesID' in filters) {
      params.ProvincesID = filters.ProvincesID ? filters.ProvincesID.value : ''
    }
    if ('DistrictsID' in filters) {
      params.DistrictsID = filters.DistrictsID ? filters.DistrictsID.value : ''
    }
    if ('Status' in filters) {
      params.Status = filters.Status ? filters.Status.value : ''
    }
    if ('IsMemberSet' in filters) {
      params.IsMemberSet = filters.IsMemberSet ? filters.IsMemberSet.value : ''
    }
    if ('TagsOrder' in filters) {
      params.TagsOrder = filters.TagsOrder ? filters.TagsOrder.value : ''
    }
    if ('Warranty' in filters) {
      params.Warranty = filters.Warranty ? filters.Warranty.value : ''
    }
    if ('onoff' in filters) {
      params.onoff = filters.onoff ? filters.onoff.value : ''
    }
    if ('apptype' in filters) {
      params.apptype = filters.apptype ? filters.apptype.value : ''
    }
    if ('BirthDateStart' in filters) {
      params.BirthDateStart = filters.BirthDateStart
        ? moment(filters.BirthDateStart).format('DD/MM/yyyy')
        : null
    }
    if ('BirthDateEnd' in filters) {
      params.BirthDateEnd = filters.BirthDateEnd
        ? moment(filters.BirthDateEnd).format('DD/MM/yyyy')
        : null
    }
    if ('DateOrderStart' in filters) {
      params.DateOrderStart = filters.DateOrderStart
        ? moment(filters.DateOrderStart).format('DD/MM/yyyy')
        : null
    }
    if ('DateOrderEnd' in filters) {
      params.DateOrderEnd = filters.DateOrderEnd
        ? moment(filters.DateOrderEnd).format('DD/MM/yyyy')
        : filters.DateOrderStart
        ? moment(filters.DateOrderStart).format('DD/MM/yyyy')
        : null
    }
    if ('TagWL' in filters) {
      params.TagWL = filters.TagWL
        ? filters.TagWL.map(item => item.value).join(',')
        : ''
    }
    if ('TagsTC' in filters) {
      params.TagsTC = filters.TagsTC
        ? filters.TagsTC.map(item => item.value).join(',')
        : ''
    }
    if ('TypeCN' in filters) {
      params.TypeCN = filters.TypeCN
        ? filters.TypeCN.map(item => item.value).join(',')
        : ''
    }
    if ('PaymentMethods' in filters) {
      params.PaymentMethods = filters.PaymentMethods
        ? filters.PaymentMethods.map(item => item.value).join(',')
        : ''
    }
    if ('StatusServices' in filters) {
      params.StatusServices = filters.StatusServices
        ? filters.StatusServices.map(item => item.value).join(',')
        : ''
    }
    if ('TypeServices' in filters) {
      params.TypeServices = filters.TypeServices
        ? filters.TypeServices.map(item => item.value).join(',')
        : ''
    }
    if ('TypeService' in filters) {
      params.TypeService = filters.TypeService ? filters.TypeService.value : ''
    }
    if ('ten_nghiep_vu' in filters) {
      params.ten_nghiep_vu = filters.ten_nghiep_vu
        ? filters.ten_nghiep_vu.value
        : ''
    }
    if ('ServiceIDs' in filters) {
      params.ServiceIDs = filters.ServiceIDs
        ? filters.ServiceIDs.map(item => item.value).join(',')
        : ''
    }
    if ('ExpiryDateEnd' in filters) {
      params.ExpiryDateEnd = filters.ExpiryDateEnd
        ? moment(filters.ExpiryDateEnd).format('DD/MM/yyyy')
        : null
    }
    if ('ExpiryDateStart' in filters) {
      params.ExpiryDateStart = filters.ExpiryDateStart
        ? moment(filters.ExpiryDateStart).format('DD/MM/yyyy')
        : null
    }
    if ('UsedUpDateEnd' in filters) {
      params.UsedUpDateEnd = filters.UsedUpDateEnd
        ? moment(filters.UsedUpDateEnd).format('DD/MM/yyyy')
        : null
    }
    if ('UsedUpDateStart' in filters) {
      params.UsedUpDateStart = filters.UsedUpDateStart
        ? moment(filters.UsedUpDateStart).format('DD/MM/yyyy')
        : null
    }
    if ('ViewType' in filters) {
      params.ViewType = filters.ViewType ? filters.ViewType.join(',') : ''
    }
    if ('CustomType' in filters) {
      params.CustomType = filters.CustomType
        ? filters.CustomType.map(item => item.value).join(',')
        : ''
    }
    if ('TenDichvu' in filters) {
      params.TenDichvu = filters.TenDichvu
        ? filters.TenDichvu.map(item => item.value).join(',')
        : ''
    }
    if ('Loai' in filters) {
      params.Loai = filters.Loai ? filters.Loai.value : ''
    }
    if ('StatusAtHome' in filters) {
      params.StatusAtHome = filters.StatusAtHome
        ? filters.StatusAtHome.value
        : ''
    }
    if ('StatusBook' in filters) {
      params.StatusBook = filters.StatusBook ? filters.StatusBook.value : ''
    }
    if ('Bank' in filters) {
      params.Bank = filters.Bank ? filters.Bank.value : ''
    }
    if ('StatusMember' in filters) {
      params.StatusMember = filters.StatusMember
        ? filters.StatusMember.value
        : ''
    }
    if ('UserID' in filters) {
      params.UserID = filters.UserID
        ? filters.UserID.map(item => item.value).join(',')
        : ''
    }
    if ('StatusBooking' in filters) {
      params.Status = filters?.StatusBooking
        ? filters.StatusBooking.map(item => item.value).join(',')
        : ''
      delete params.StatusBooking
    }
    if ('MemberGroupID' in filters) {
      params.MemberGroupID = filters.MemberGroupID
        ? filters.MemberGroupID.map(item => item.value).join(',')
        : ''
    }
    if ('UserServiceIDs' in filters) {
      params.UserServiceIDs = filters?.UserServiceIDs
        ? filters.UserServiceIDs.map(item => item.value).join(',')
        : ''
    }
    if ('CardServiceID' in filters) {
      params.CardServiceID = filters?.CardServiceID
        ? filters.CardServiceID.map(item => item.value).join(',')
        : ''
    }
    if ('ServiceOriginalID' in filters) {
      params.ServiceOriginalID = filters?.ServiceOriginalID
        ? filters.ServiceOriginalID.map(item => item.value).join(',')
        : ''
    }
    return params
  },
  getRequestParamsToggle: (filters, config) => {
    let params = { ...filters }
    if (config) {
      const { auth } = store.getState()
      const { AmountExport } = {
        AmountExport: auth?.GlobalConfig?.Admin?.AmountExport
      }
      if (AmountExport && Number(AmountExport) > 0) {
        params.Ps = Number(AmountExport)
      }
      if (!AmountExport && config.Total < 1500) {
        params.Ps = 1500
      }
      params.Pi = 1
    }
    if ('DateStart' in filters) {
      params.DateStart = filters.DateStart
        ? moment(filters.DateStart).format('DD/MM/yyyy')
        : null
      if (filters?.isSetTime) {
        params.DateStart = filters.DateStart
          ? moment(filters.DateStart).format('DD/MM/yyyy HH:mm')
          : null
      }
    }
    if ('DateEnd' in filters) {
      params.DateEnd = filters.DateEnd
        ? moment(filters.DateEnd).format('DD/MM/yyyy')
        : null
      if (filters?.isSetTime) {
        params.DateEnd = filters.DateEnd
          ? moment(filters.DateEnd).format('DD/MM/yyyy HH:mm')
          : null
      }
    }
    if ('OSFrom' in filters) {
      params.OSFrom = filters.OSFrom
        ? moment(filters.OSFrom).format('DD/MM/yyyy')
        : null
    }
    if ('OSTo' in filters) {
      params.OSTo = filters.OSTo
        ? moment(filters.OSTo).format('DD/MM/yyyy')
        : null
    }
    if ('StaffID' in filters) {
      params.StaffID = filters.StaffID ? filters.StaffID.value : ''
    }
    if ('GroupCustomerID' in filters) {
      params.GroupCustomerID = filters.GroupCustomerID
        ? filters.GroupCustomerID.value
        : ''
    }
    if ('StatusMonetCard' in filters) {
      params.StatusMonetCard = filters.StatusMonetCard
        ? filters.StatusMonetCard.value
        : ''
    }
    if ('StatusWallet' in filters) {
      params.StatusWallet = filters.StatusWallet
        ? filters.StatusWallet.value
        : ''
    }
    if ('SourceName' in filters) {
      params.SourceName = filters.SourceName ? filters.SourceName.value : ''
    }
    if ('LevelUp' in filters) {
      params.LevelUp = filters.LevelUp ? filters.LevelUp.value : ''
    }
    if ('MemberID' in filters) {
      params.MemberID = filters.MemberID ? filters.MemberID.value : ''
    }
    if ('BrandOrderID' in filters) {
      params.BrandOrderID = filters.BrandOrderID
        ? filters.BrandOrderID.value
        : ''
    }
    if ('ProductOrderID' in filters) {
      params.ProductOrderID = filters.ProductOrderID
        ? filters.ProductOrderID.value
        : ''
    }
    if ('TypeOrder' in filters) {
      params.TypeOrder = filters.TypeOrder
        ? filters.TypeOrder.map(item => item.value).join(',')
        : ''
    }
    if ('MemberIDs' in filters) {
      params.MemberIDs = filters.MemberIDs
        ? filters.MemberIDs.map(item => item.value).join(',')
        : ''
    }
    if ('DvGoc' in filters) {
      params.DvGoc = filters.DvGoc
        ? filters.DvGoc.map(item => item.value).join(',')
        : ''
    }
    if ('DvThe' in filters) {
      params.DvThe = filters.DvThe
        ? filters.DvThe.map(item => item.value).join(',')
        : ''
    }
    if ('ProvincesID' in filters) {
      params.ProvincesID = filters.ProvincesID ? filters.ProvincesID.value : ''
    }
    if ('DistrictsID' in filters) {
      params.DistrictsID = filters.DistrictsID ? filters.DistrictsID.value : ''
    }
    if ('BirthDateStart' in filters) {
      params.BirthDateStart = filters.BirthDateStart
        ? moment(filters.BirthDateStart).format('DD/MM/yyyy')
        : null
    }
    if ('BirthDateEnd' in filters) {
      params.BirthDateEnd = filters.BirthDateEnd
        ? moment(filters.BirthDateEnd).format('DD/MM/yyyy')
        : null
    }
    if ('DateOrderStart' in filters) {
      params.DateOrderStart = filters.DateOrderStart
        ? moment(filters.DateOrderStart).format('DD/MM/yyyy')
        : null
    }
    if ('DateOrderEnd' in filters) {
      params.DateOrderEnd = filters.DateOrderEnd
        ? moment(filters.DateOrderEnd).format('DD/MM/yyyy')
        : filters.DateOrderStart
        ? moment(filters.DateOrderStart).format('DD/MM/yyyy')
        : null
    }
    if ('StatusServices' in filters) {
      params.StatusServices = filters.StatusServices
        ? filters.StatusServices.map(item => item.value).join(',')
        : ''
    }
    if ('TypeServices' in filters) {
      params.TypeServices = filters.TypeServices
        ? filters.TypeServices.map(item => item.value).join(',')
        : ''
    }
    if ('TypeService' in filters) {
      params.TypeService = filters.TypeService ? filters.TypeService.value : ''
    }
    if ('ServiceIDs' in filters) {
      params.ServiceIDs = filters.ServiceIDs
        ? filters.ServiceIDs.map(item => item.value).join(',')
        : ''
    }
    if ('ExpiryDateEnd' in filters) {
      params.ExpiryDateEnd = filters.ExpiryDateEnd
        ? moment(filters.ExpiryDateEnd).format('DD/MM/yyyy')
        : null
    }
    if ('ExpiryDateStart' in filters) {
      params.ExpiryDateStart = filters.ExpiryDateStart
        ? moment(filters.ExpiryDateStart).format('DD/MM/yyyy')
        : null
    }
    if ('UsedUpDateEnd' in filters) {
      params.UsedUpDateEnd = filters.UsedUpDateEnd
        ? moment(filters.UsedUpDateEnd).format('DD/MM/yyyy')
        : null
    }
    if ('UsedUpDateStart' in filters) {
      params.UsedUpDateStart = filters.UsedUpDateStart
        ? moment(filters.UsedUpDateStart).format('DD/MM/yyyy')
        : null
    }
    if ('LastUsedFrom' in filters) {
      params.LastUsedFrom = filters.LastUsedFrom
        ? moment(filters.LastUsedFrom).format('DD/MM/yyyy')
        : null
    }
    if ('LastUsedTo' in filters) {
      params.LastUsedTo = filters.LastUsedTo
        ? moment(filters.LastUsedTo).format('DD/MM/yyyy')
        : null
    }
    if ('FrequencyDateStart' in filters) {
      params.FrequencyDateStart = filters.FrequencyDateStart
        ? moment(filters.FrequencyDateStart).format('DD/MM/yyyy')
        : null
    }
    if ('FrequencyDateEnd' in filters) {
      params.FrequencyDateEnd = filters.FrequencyDateEnd
        ? moment(filters.FrequencyDateEnd).format('DD/MM/yyyy')
        : null
    }
    if ('CateServiceIDs' in filters) {
      params.CateServiceIDs = filters.CateServiceIDs
        ? filters.CateServiceIDs.map(item => item.value).join(',')
        : ''
    }
    if ('Frequency' in filters) {
      params.Frequency = filters.Frequency ? filters.Frequency.value : ''
    }
    if ('FrequencyDay' in filters) {
      params.FrequencyDay = filters.FrequencyDay
    }
    if ('DayService' in filters) {
      params.DayService = filters.DayService
    }
    if ('GroupMemberIDs' in filters) {
      params.GroupMemberIDs = filters.GroupMemberIDs
        ? filters.GroupMemberIDs.map(x => x.value)
        : []
    }
    return params
  },
  getRequestParamsCourse: (filters, config) => {
    let params = { ...filters }
    if (config) {
      const { auth } = store.getState()
      const { AmountExport } = {
        AmountExport: auth?.GlobalConfig?.Admin?.AmountExport
      }
      if (AmountExport && Number(AmountExport) > 0) {
        params.Pi = Number(AmountExport)
      }
      if (!AmountExport && config.Total < 1500) {
        params.Pi = 1500
      }
      params.Pi = 1
    }

    let pi = params.Pi
    let ps = params.Ps

    let DayToPay = [
      params.filter.FromDebt
        ? moment(params.filter.FromDebt).format('YYYY-MM-DD')
        : '',
      params.filter.ToDebt
        ? moment(params.filter.ToDebt)
            .set({
              hour: '23',
              minute: '59',
              second: '59'
            })
            .format('YYYY-MM-DD HH:mm:ss')
        : ''
    ]

    let DayStatus = [
      params.filter.FromDayStatus
        ? moment(params.filter.FromDayStatus).format('YYYY-MM-DD')
        : '',
      params.filter.ToDayStatus
        ? moment(params.filter.ToDayStatus)
            .set({
              hour: '23',
              minute: '59',
              second: '59'
            })
            .format('YYYY-MM-DD HH:mm:ss')
        : ''
    ]

    params = {
      ...params,
      filter: {
        ...params.filter,
        Tags: params.filter.Tags
          ? ',&' + params.filter.Tags.map(x => x.value).toString()
          : '',
        DayToPay,
        DayStatus,
        Places: params.filter?.Places?.value || '',
        Status: params.filter?.Status
          ? params.filter?.Status.map(x => x.value).toString()
          : ''
      },
      filterCourse: {
        ...params.filterCourse,
        ID: params.filterCourse.ID ? params.filterCourse.ID.value : '',
        Tags: params.filterCourse.Tags
          ? ',&' + params.filterCourse.Tags.map(x => x.value).toString()
          : ''
      },
      pi,
      ps
    }

    return params
  }
}
